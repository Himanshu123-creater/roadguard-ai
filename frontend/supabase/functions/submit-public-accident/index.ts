import { createClient } from 'https://esm.sh/@supabase/supabase-js@2'

// NOTE: Wildcard CORS is kept temporarily for the public hackathon MVP.
// CORS is NOT an abuse-prevention mechanism; production deployment must
// restrict Access-Control-Allow-Origin to the deployed frontend origin(s).
const CORS_HEADERS = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
}

const ALLOWED_INCIDENT_TYPES = new Set([
  'Collision',
  'Rollover',
  'Pedestrian Incident',
  'Two-Wheeler Skid',
  'Multi-Vehicle Pileup',
  'Road Hazard / Debris',
  'Other',
])

const ALLOWED_SEVERITIES = new Set(['low', 'moderate', 'high', 'critical'])
const MAX_REQUEST_BYTES = 6 * 1024 * 1024 // 6 MB total multipart request limit
const MAX_IMAGE_BYTES = 5 * 1024 * 1024 // 5 MB image limit
const RATE_LIMIT_WINDOW_SECONDS = 600 // 10 minutes
const RATE_LIMIT_MAX_REQUESTS = 5

function jsonResponse(body: Record<string, unknown>, status = 200) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { ...CORS_HEADERS, 'Content-Type': 'application/json' },
  })
}

async function sha256Hex(input: string): Promise<string> {
  const bytes = new TextEncoder().encode(input)
  const digest = await crypto.subtle.digest('SHA-256', bytes)
  return Array.from(new Uint8Array(digest))
    .map((b) => b.toString(16).padStart(2, '0'))
    .join('')
}

function getTrustedClientIp(req: Request): string {
  const cfIp = req.headers.get('cf-connecting-ip')?.trim()
  if (cfIp) return cfIp

  const realIp = req.headers.get('x-real-ip')?.trim()
  if (realIp) return realIp

  // Never trust the leftmost x-forwarded-for entry (easily spoofed by clients).
  // Prefer the rightmost proxy-appended entry if present.
  const xff = req.headers.get('x-forwarded-for')
  if (xff) {
    const parts = xff
      .split(',')
      .map((part) => part.trim())
      .filter(Boolean)
    if (parts.length > 0) {
      return parts[parts.length - 1]
    }
  }

  return 'missing-ip'
}

function detectImageExtension(bytes: Uint8Array, declaredMime: string): string | null {
  if (bytes.length < 12) return null

  // JPEG: FF D8 FF
  if (
    bytes[0] === 0xff &&
    bytes[1] === 0xd8 &&
    bytes[2] === 0xff &&
    (declaredMime === 'image/jpeg' || declaredMime === 'image/jpg')
  ) {
    return 'jpg'
  }

  // PNG: 89 50 4E 47 0D 0A 1A 0A
  if (
    bytes[0] === 0x89 &&
    bytes[1] === 0x50 &&
    bytes[2] === 0x4e &&
    bytes[3] === 0x47 &&
    bytes[4] === 0x0d &&
    bytes[5] === 0x0a &&
    bytes[6] === 0x1a &&
    bytes[7] === 0x0a &&
    declaredMime === 'image/png'
  ) {
    return 'png'
  }

  // WebP: "RIFF" .... "WEBP"
  if (
    bytes[0] === 0x52 &&
    bytes[1] === 0x49 &&
    bytes[2] === 0x46 &&
    bytes[3] === 0x46 &&
    bytes[8] === 0x57 &&
    bytes[9] === 0x45 &&
    bytes[10] === 0x42 &&
    bytes[11] === 0x50 &&
    declaredMime === 'image/webp'
  ) {
    return 'webp'
  }

  return null
}

async function verifyCaptchaIfConfigured(token: string): Promise<boolean> {
  const captchaSecret = Deno.env.get('CAPTCHA_SECRET_KEY')
  if (!captchaSecret) {
    // CAPTCHA not yet enabled; hook is ready for Turnstile/hCaptcha secret configuration.
    return true
  }

  if (!token) return false

  const verifyUrl =
    Deno.env.get('CAPTCHA_VERIFY_URL') ||
    'https://challenges.cloudflare.com/turnstile/v0/siteverify'

  const res = await fetch(verifyUrl, {
    method: 'POST',
    headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
    body: new URLSearchParams({ secret: captchaSecret, response: token }),
  })

  if (!res.ok) return false
  const payload = await res.json()
  return Boolean(payload?.success)
}

async function cleanupUploadedImage(
  supabaseAdmin: ReturnType<typeof createClient>,
  objectPath: string | null
) {
  if (!objectPath) return
  try {
    const { error: removeError } = await supabaseAdmin.storage
      .from('accident-images')
      .remove([objectPath])
    if (removeError) {
      console.error('Storage cleanup failed for orphaned upload.')
    }
  } catch {
    console.error('Storage cleanup threw an unexpected error.')
  }
}

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') {
    return new Response('ok', { headers: CORS_HEADERS })
  }

  if (req.method !== 'POST') {
    return jsonResponse({ error: 'Method not allowed.' }, 405)
  }

  // Reject oversized request bodies before buffering req.formData()
  const contentLengthHeader = req.headers.get('content-length')
  if (contentLengthHeader !== null) {
    const contentLength = Number(contentLengthHeader)
    if (!Number.isFinite(contentLength) || contentLength < 0) {
      return jsonResponse({ error: 'Invalid Content-Length header.' }, 400)
    }
    if (contentLength > MAX_REQUEST_BYTES) {
      return jsonResponse(
        { error: 'Request payload too large. Maximum allowed size is 6 MB.' },
        413
      )
    }
  }

  const supabaseUrl = Deno.env.get('SUPABASE_URL')
  const serviceRoleKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')

  if (!supabaseUrl || !serviceRoleKey) {
    return jsonResponse({ error: 'Server configuration error.' }, 500)
  }

  const supabaseAdmin = createClient(supabaseUrl, serviceRoleKey, {
    auth: { persistSession: false, autoRefreshToken: false },
  })

  let uploadedPath: string | null = null

  try {
    const formData = await req.formData()

    // 1. Honeypot check (bots typically fill hidden fields)
    const honeypot = String(formData.get('website') ?? '').trim()
    if (honeypot.length > 0) {
      return jsonResponse({ error: 'Invalid submission.' }, 400)
    }

    // 2. Optional CAPTCHA verification (enforced when CAPTCHA_SECRET_KEY is set)
    const captchaToken = String(formData.get('captchaToken') ?? '').trim()
    const captchaValid = await verifyCaptchaIfConfigured(captchaToken)
    if (!captchaValid) {
      return jsonResponse({ error: 'CAPTCHA verification failed.' }, 403)
    }

    // 3. Atomic server-side rate limiting per salted, hashed client IP
    const clientIp = getTrustedClientIp(req)
    const rateLimitSalt = Deno.env.get('RATE_LIMIT_SALT') ?? ''
    const ipHash = await sha256Hex(`${rateLimitSalt}:${clientIp}`)

    const { data: allowed, error: rateErr } = await supabaseAdmin.rpc(
      'consume_public_rate_limit',
      {
        p_ip_hash: ipHash,
        p_window_seconds: RATE_LIMIT_WINDOW_SECONDS,
        p_max_requests: RATE_LIMIT_MAX_REQUESTS,
      }
    )

    if (rateErr || typeof allowed !== 'boolean') {
      return jsonResponse({ error: 'Unable to process request.' }, 500)
    }

    if (!allowed) {
      return jsonResponse(
        { error: 'Too many submissions. Please wait a few minutes before trying again.' },
        429
      )
    }

    // 4. Validate all submitted fields
    const incidentType = String(formData.get('incident_type') ?? '').trim()
    const severityRaw = String(formData.get('severity') ?? 'moderate').trim().toLowerCase()
    const description = String(formData.get('description') ?? '').trim()
    const locationName = String(formData.get('location_name') ?? '').trim()
    const latRaw = String(formData.get('latitude') ?? '').trim()
    const lngRaw = String(formData.get('longitude') ?? '').trim()

    if (!ALLOWED_INCIDENT_TYPES.has(incidentType)) {
      return jsonResponse({ error: 'Invalid incident type selected.' }, 400)
    }

    if (!ALLOWED_SEVERITIES.has(severityRaw)) {
      return jsonResponse({ error: 'Invalid severity level.' }, 400)
    }

    if (locationName.length < 3 || locationName.length > 300) {
      return jsonResponse(
        { error: 'Accident location must be between 3 and 300 characters.' },
        400
      )
    }

    if (description.length < 10 || description.length > 2000) {
      return jsonResponse(
        { error: 'Description must be between 10 and 2000 characters.' },
        400
      )
    }

    // Reject empty strings explicitly so Number("") never evaluates to 0
    if (!latRaw || !lngRaw) {
      return jsonResponse({ error: 'Latitude and longitude are required.' }, 400)
    }

    const latitude = Number(latRaw)
    const longitude = Number(lngRaw)
    if (
      !Number.isFinite(latitude) ||
      !Number.isFinite(longitude) ||
      latitude < -90 ||
      latitude > 90 ||
      longitude < -180 ||
      longitude > 180
    ) {
      return jsonResponse({ error: 'Latitude and longitude must be valid coordinates.' }, 400)
    }

    // 5. Validate & upload optional accident image
    const imageEntry = formData.get('image')
    if (imageEntry instanceof File && imageEntry.size > 0) {
      if (imageEntry.size > MAX_IMAGE_BYTES) {
        return jsonResponse({ error: 'Image must be 5 MB or smaller.' }, 400)
      }

      const fileBytes = new Uint8Array(await imageEntry.arrayBuffer())
      const ext = detectImageExtension(fileBytes, imageEntry.type)
      if (!ext) {
        return jsonResponse(
          { error: 'Only valid JPEG, PNG, or WebP images are allowed.' },
          400
        )
      }

      const objectPath = `public/${crypto.randomUUID()}.${ext}`
      const { error: uploadError } = await supabaseAdmin.storage
        .from('accident-images')
        .upload(objectPath, fileBytes, {
          contentType: imageEntry.type,
          upsert: false,
        })

      if (uploadError) {
        return jsonResponse({ error: 'Failed to store uploaded image.' }, 500)
      }

      uploadedPath = objectPath
    }

    // 6. Insert validated accident record (reporter_id = null, status = 'reported')
    const { data: inserted, error: insertError } = await supabaseAdmin
      .from('accidents')
      .insert({
        reporter_id: null,
        incident_type: incidentType,
        description,
        location_name: locationName,
        latitude,
        longitude,
        severity: severityRaw,
        status: 'reported',
        image_path: uploadedPath,
        submission_source: 'public',
      })
      .select('id, status, created_at')
      .single()

    if (insertError || !inserted) {
      await cleanupUploadedImage(supabaseAdmin, uploadedPath)
      return jsonResponse({ error: 'Failed to save accident report.' }, 500)
    }

    return jsonResponse(
      {
        id: inserted.id,
        status: inserted.status,
        created_at: inserted.created_at,
      },
      201
    )
  } catch {
    await cleanupUploadedImage(supabaseAdmin, uploadedPath)
    return jsonResponse({ error: 'Invalid request payload.' }, 400)
  }
})
