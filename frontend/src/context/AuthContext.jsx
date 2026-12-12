import { useCallback, useEffect, useRef, useState } from 'react'
import { supabase } from '../lib/supabase'
import { AuthContext } from './useAuth'

export function AuthProvider({ children }) {
  const [session, setSession] = useState(null)
  const [user, setUser] = useState(null)
  const [profile, setProfile] = useState(null)
  const [profileError, setProfileError] = useState(null)
  const [loading, setLoading] = useState(true)

  // Monotonic counter to prevent stale async profile fetches from overwriting newer auth state
  const fetchSeqRef = useRef(0)

  const loadProfile = useCallback(async (userId) => {
    const seq = ++fetchSeqRef.current

    if (!userId) {
      setProfile(null)
      setProfileError(null)
      setLoading(false)
      return
    }

    setLoading(true)
    setProfileError(null)

    try {
      const { data, error } = await supabase
        .from('profiles')
        .select('id, full_name, role, hospital_id, created_at')
        .eq('id', userId)
        .single()

      if (seq !== fetchSeqRef.current) return

      if (error) {
        setProfile(null)
        setProfileError(error.message || 'Failed to load user profile.')
      } else {
        setProfile(data)
        setProfileError(null)
      }
    } catch (err) {
      if (seq !== fetchSeqRef.current) return
      setProfile(null)
      setProfileError(err instanceof Error ? err.message : 'Unexpected profile loading error.')
    } finally {
      if (seq === fetchSeqRef.current) {
        setLoading(false)
      }
    }
  }, [])

  useEffect(() => {
    let active = true

    const initAuth = async () => {
      try {
        const { data, error } = await supabase.auth.getSession()
        if (!active) return

        if (error) {
          setSession(null)
          setUser(null)
          setProfile(null)
          setProfileError(error.message)
          setLoading(false)
          return
        }

        const currentSession = data?.session ?? null
        setSession(currentSession)
        setUser(currentSession?.user ?? null)

        if (currentSession?.user?.id) {
          await loadProfile(currentSession.user.id)
        } else {
          setProfile(null)
          setProfileError(null)
          setLoading(false)
        }
      } catch (err) {
        if (!active) return
        setSession(null)
        setUser(null)
        setProfile(null)
        setProfileError(err instanceof Error ? err.message : 'Authentication initialization failed.')
        setLoading(false)
      }
    }

    initAuth()

    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange((_event, nextSession) => {
      if (!active) return
      setSession(nextSession)
      setUser(nextSession?.user ?? null)

      if (nextSession?.user?.id) {
        // Defer outside the auth callback lock and guard with fetchSeqRef
        queueMicrotask(() => {
          if (active) {
            loadProfile(nextSession.user.id)
          }
        })
      } else {
        ++fetchSeqRef.current
        setProfile(null)
        setProfileError(null)
        setLoading(false)
      }
    })

    return () => {
      active = false
      subscription.unsubscribe()
    }
  }, [loadProfile])

  const signIn = useCallback(async (email, password) => {
    const { data, error } = await supabase.auth.signInWithPassword({
      email: email.trim(),
      password,
    })
    if (error) throw error
    return data
  }, [])

  const signUp = useCallback(async ({ fullName, email, password }) => {
    const { data, error } = await supabase.auth.signUp({
      email: email.trim(),
      password,
      options: {
        data: {
          full_name: fullName.trim(),
        },
      },
    })
    if (error) throw error
    return data
  }, [])

  const signOut = useCallback(async () => {
    const { error } = await supabase.auth.signOut()
    if (error) throw error
  }, [])

  const refreshProfile = useCallback(async () => {
    if (user?.id) {
      await loadProfile(user.id)
    }
  }, [loadProfile, user])

  const value = {
    session,
    user,
    profile,
    role: profile?.role ?? null,
    profileError,
    loading,
    signIn,
    signUp,
    signOut,
    refreshProfile,
  }

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>
}
