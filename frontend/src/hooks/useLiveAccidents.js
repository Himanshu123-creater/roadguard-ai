import { useCallback, useEffect, useState } from 'react'
import { supabase } from '../lib/supabase'
import { ACCIDENT_STATUS_OPTIONS, normalizeSupabaseAccident } from '../utils/accidentNormalizer'

const ALLOWED_STATUS_VALUES = new Set(ACCIDENT_STATUS_OPTIONS.map((opt) => opt.value))

const ACCIDENT_SELECT_COLUMNS =
  'id, reporter_id, incident_type, description, location_name, latitude, longitude, severity, status, incident_time, created_at, image_path, submission_source'

async function queryAccidents() {
  return supabase
    .from('accidents')
    .select(ACCIDENT_SELECT_COLUMNS)
    .order('created_at', { ascending: false })
}

export function useLiveAccidents(enabled = true) {
  const [liveReports, setLiveReports] = useState([])
  const [loading, setLoading] = useState(Boolean(enabled))
  const [error, setError] = useState(null)
  const [realtimeStatus, setRealtimeStatus] = useState('IDLE')

  const refresh = useCallback(async () => {
    if (!enabled) {
      setLiveReports([])
      setLoading(false)
      setError(null)
      return
    }

    setLoading(true)
    setError(null)

    try {
      const { data, error: queryError } = await queryAccidents()
      if (queryError) {
        setError(queryError.message || 'Unable to load accident reports from Supabase.')
        setLiveReports([])
      } else {
        setLiveReports((data || []).map(normalizeSupabaseAccident))
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unexpected error loading accident reports.')
      setLiveReports([])
    } finally {
      setLoading(false)
    }
  }, [enabled])

  useEffect(() => {
    if (!enabled) return undefined

    let active = true
    let channel = null

    const initLiveFeed = async () => {
      try {
        // Ensure Realtime socket uses the current authenticated JWT before subscribing
        const { data: sessionData } = await supabase.auth.getSession()
        if (!active) return

        const accessToken = sessionData?.session?.access_token
        if (accessToken) {
          await supabase.realtime.setAuth(accessToken)
        }

        const { data, error: queryError } = await queryAccidents()
        if (!active) return

        if (queryError) {
          setError(queryError.message || 'Unable to load accident reports from Supabase.')
          setLiveReports([])
        } else {
          setError(null)
          setLiveReports((data || []).map(normalizeSupabaseAccident))
        }
      } catch (err) {
        if (!active) return
        setError(err instanceof Error ? err.message : 'Unexpected error loading accident reports.')
        setLiveReports([])
      } finally {
        if (active) {
          setLoading(false)
        }
      }

      if (!active) return

      // Use a unique channel name per effect mount to prevent React StrictMode
      // mount -> unmount -> remount channel topic collisions during async removal.
      const channelName = `public-accidents-live-${crypto.randomUUID()}`
      setRealtimeStatus('SUBSCRIBING')

      channel = supabase
        .channel(channelName)
        .on(
          'postgres_changes',
          { event: '*', schema: 'public', table: 'accidents' },
          (payload) => {
            if (!active) return

            if (import.meta.env.DEV) {
              console.debug('[Realtime:accidents] Event received:', {
                eventType: payload.eventType,
                id: payload.new?.id ?? payload.old?.id,
              })
            }

            if (payload.eventType === 'INSERT' && payload.new) {
              const normalized = normalizeSupabaseAccident(payload.new)
              setLiveReports((prev) => {
                if (prev.some((item) => item.id === normalized.id)) return prev
                return [normalized, ...prev]
              })
            } else if (payload.eventType === 'UPDATE' && payload.new) {
              const normalized = normalizeSupabaseAccident(payload.new)
              setLiveReports((prev) =>
                prev.map((item) => (item.id === normalized.id ? normalized : item))
              )
            } else if (payload.eventType === 'DELETE' && payload.old?.id) {
              setLiveReports((prev) => prev.filter((item) => item.id !== payload.old.id))
            }
          }
        )
        .subscribe((status, err) => {
          if (!active) return
          setRealtimeStatus(status)

          if (import.meta.env.DEV) {
            console.debug('[Realtime:accidents] Subscription status:', status, err ? err.message : '')
          }

          if (status === 'CHANNEL_ERROR' || status === 'TIMED_OUT') {
            if (import.meta.env.DEV) {
              console.warn('[Realtime:accidents] Subscription issue:', status, err?.message || '')
            }
          }
        })
    }

    initLiveFeed()

    return () => {
      active = false
      if (channel) {
        supabase.removeChannel(channel)
      }
    }
  }, [enabled])

  const updateAccidentStatus = useCallback(async (accidentId, nextStatus) => {
    if (!ALLOWED_STATUS_VALUES.has(nextStatus)) {
      throw new Error('Invalid accident status selected.')
    }

    const { data, error: updateError } = await supabase
      .from('accidents')
      .update({ status: nextStatus })
      .eq('id', accidentId)
      .select(ACCIDENT_SELECT_COLUMNS)
      .single()

    if (updateError || !data) {
      throw new Error(updateError?.message || 'Permission denied or unable to update accident status.')
    }

    const normalized = normalizeSupabaseAccident(data)
    setLiveReports((prev) =>
      prev.map((item) => (item.id === normalized.id ? normalized : item))
    )
    return normalized
  }, [])

  return {
    liveReports: enabled ? liveReports : [],
    loading: enabled ? loading : false,
    error: enabled ? error : null,
    realtimeStatus: enabled ? realtimeStatus : 'IDLE',
    refresh,
    updateAccidentStatus,
  }
}
