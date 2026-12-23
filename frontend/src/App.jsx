import React, { useEffect, useRef, useState } from 'react'
import { MapContainer, TileLayer, Marker, Popup, useMap } from 'react-leaflet'
import L from 'leaflet'
import api from './api'

delete L.Icon.Default.prototype._getIconUrl
L.Icon.Default.mergeOptions({
  iconRetinaUrl: 'https://cdnjs.cloudflare.com/ajax/libs/leaflet/1.9.4/images/marker-icon-2x.png',
  iconUrl: 'https://cdnjs.cloudflare.com/ajax/libs/leaflet/1.9.4/images/marker-icon.png',
  shadowUrl: 'https://cdnjs.cloudflare.com/ajax/libs/leaflet/1.9.4/images/marker-shadow.png'
})

const GOOGLE_CLIENT_ID = import.meta.env.VITE_GOOGLE_CLIENT_ID

const apiError = e => {
  const d = e.response?.data?.detail
  if (Array.isArray(d)) return d.map(x => x.msg).join(' ')
  if (typeof d === 'string') return d
  return e.response ? 'Request failed. Please try again.' : 'Cannot connect to backend.'
}

const localDate = d => new Date(d.getTime() - d.getTimezoneOffset() * 60000).toISOString().slice(0, 16)

function MapCenterUpdater({ lat, lng }) {
  const map = useMap()

  useEffect(() => {
    const latitude = Number(lat)
    const longitude = Number(lng)

    if (Number.isFinite(latitude) && Number.isFinite(longitude)) {
      map.setView([latitude, longitude], 15, { animate: true })
    }
  }, [map, lat, lng])

  return null
}

export default function App() {
  const [user, setUser] = useState(null)
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [name, setName] = useState('')
  const [role, setRole] = useState('user')
  const [register, setRegister] = useState(false)
  const [showAuth, setShowAuth] = useState(false)
  const [message, setMessage] = useState('')
  const [kind, setKind] = useState('info')
  const [busy, setBusy] = useState(false)

  // Google Sign-In
  const googleButtonRef = useRef(null)
  const [googleBusy, setGoogleBusy] = useState(false)

  // Forgot password states
  const [forgotMode, setForgotMode] = useState(false)
  const [forgotStep, setForgotStep] = useState('email')
  const [resetEmail, setResetEmail] = useState('')
  const [resetOtp, setResetOtp] = useState('')
  const [resetToken, setResetToken] = useState('')
  const [newPassword, setNewPassword] = useState('')
  const [confirmPassword, setConfirmPassword] = useState('')
  const [resetBusy, setResetBusy] = useState(false)

  const [destination, setDestination] = useState('')
  const [pendingParking, setPendingParking] = useState(null)

  const [lat, setLat] = useState('17.385')
  const [lng, setLng] = useState('78.4867')
  const [vehicle, setVehicle] = useState('car')
  const [places, setPlaces] = useState([])
  const [bookings, setBookings] = useState([])
  const [bookingQrUrls, setBookingQrUrls] = useState({})
  const [qrLoadingId, setQrLoadingId] = useState('')
  const [scannerActive, setScannerActive] = useState(false)
  const [scannerBusy, setScannerBusy] = useState(false)
  const [scannerMessage, setScannerMessage] = useState('')
  const [manualQrToken, setManualQrToken] = useState('')
  const scannerVideoRef = useRef(null)
  const scannerStreamRef = useRef(null)
  const [pending, setPending] = useState([])
  // Admin facility management
  const [allFacilities, setAllFacilities] = useState([])
  const [adminSummary, setAdminSummary] = useState(null)
  const [facilitiesLoading, setFacilitiesLoading] = useState(false)
  const [deletingFacilityId, setDeletingFacilityId] = useState('')
  const [locating, setLocating] = useState(false)
  const [locationAccuracy, setLocationAccuracy] = useState(null)

  const [chosen, setChosen] = useState(null)
  const [slots, setSlots] = useState([])
  const [slotId, setSlotId] = useState('')
  const [startAt, setStartAt] = useState('')
  const [endAt, setEndAt] = useState('')
  const [checking, setChecking] = useState(false)
  const [confirming, setConfirming] = useState(false)

  const [paymentBooking, setPaymentBooking] = useState(null)
  const [utr, setUtr] = useState('')
  const [pendingPayments, setPendingPayments] = useState([])
  const [submittingPayment, setSubmittingPayment] = useState(false)

  const [facility, setFacility] = useState({
    name: '',
    address: '',
    latitude: 17.385,
    longitude: 78.4867,
    description: '',
    supports_car: true,
    supports_bike: true,
    free_parking: false,
    price_per_hour: 30,
    currency: 'INR'
  })

  const [slotForm, setSlotForm] = useState({
    vehicle_type: 'car',
    count: 10,
    label_prefix: 'Slot'
  })

  const notify = (text, type = 'info') => {
    setMessage(text)
    setKind(type)
  }

  useEffect(() => {
    if (!message) return

    const timer = window.setTimeout(() => setMessage(''), 7000)
    return () => window.clearTimeout(timer)
  }, [message, kind])

  useEffect(() => {
    if (!localStorage.getItem('easypark_token')) return

    api.get('/auth/me')
      .then(r => setUser(r.data))
      .catch(() => {
        localStorage.removeItem('easypark_token')
        setUser(null)
      })
  }, [])

  // Load Google Identity Services and display the Google button on login.
  useEffect(() => {
    if (!showAuth || register || forgotMode) return

    if (!GOOGLE_CLIENT_ID) {
      console.error('VITE_GOOGLE_CLIENT_ID is missing.')
      return
    }

    let cancelled = false
    const scriptUrl = 'https://accounts.google.com/gsi/client'

    const renderGoogleButton = () => {
      if (cancelled || !googleButtonRef.current || !window.google?.accounts?.id) {
        return
      }

      googleButtonRef.current.innerHTML = ''

      window.google.accounts.id.initialize({
        client_id: GOOGLE_CLIENT_ID,
        callback: handleGoogleCredential
      })

      window.google.accounts.id.renderButton(googleButtonRef.current, {
        theme: 'outline',
        size: 'large',
        shape: 'rectangular',
        text: 'continue_with',
        width: Math.min(360, Math.max(260, googleButtonRef.current.clientWidth || 360))
      })
    }

    let script = document.querySelector(`script[src="${scriptUrl}"]`)

    if (window.google?.accounts?.id) {
      renderGoogleButton()
    } else if (script) {
      script.addEventListener('load', renderGoogleButton)
    } else {
      script = document.createElement('script')
      script.src = scriptUrl
      script.async = true
      script.defer = true
      script.onload = renderGoogleButton
      script.onerror = () => {
        if (!cancelled) {
          notify('Unable to load Google Sign-In. Please try again.', 'error')
        }
      }
      document.head.appendChild(script)
    }

    return () => {
      cancelled = true
      script?.removeEventListener('load', renderGoogleButton)
    }
  }, [showAuth, register, forgotMode])

  // Handle Google credential and authenticate with EasyPark backend.
  const handleGoogleCredential = async response => {
    if (googleBusy) return

    if (!response?.credential) {
      return notify('Google did not return a valid credential.', 'error')
    }

    setGoogleBusy(true)

    try {
      const r = await api.post('/auth/google', {
        credential: response.credential
      })

      localStorage.setItem('easypark_token', r.data.access_token)
      setUser(r.data.user)
      setShowAuth(false)
      setRegister(false)
      setForgotMode(false)
      setPassword('')

      notify('Google login successful. Welcome to EasyPark!', 'success')

      if (pendingParking && r.data.user.role === 'user') {
        openBooking(pendingParking)
        setPendingParking(null)
      } else if (pendingParking && r.data.user.role !== 'user') {
        setPendingParking(null)
        notify('Please log in with a driver account to reserve parking.', 'error')
      }
    } catch (e) {
      notify(apiError(e), 'error')
    } finally {
      setGoogleBusy(false)
    }
  }

  // Normal login and registration
  const auth = async e => {
    e.preventDefault()

    if (busy) return

    if (register && name.trim().length < 2) {
      return notify('Name must contain at least 2 characters.', 'error')
    }

    if (password.length < 8 || password.length > 72) {
      return notify('Password must be 8 to 72 characters.', 'error')
    }

    setBusy(true)

    try {
      const r = register
        ? await api.post('/auth/register', {
            name: name.trim(),
            email: email.trim(),
            password,
            role
          })
        : await api.post('/auth/login', {
            email: email.trim(),
            password
          })

      localStorage.setItem('easypark_token', r.data.access_token)
      setUser(r.data.user)
      setShowAuth(false)
      setPassword('')

      notify(register ? 'Registration successful.' : 'Login successful.', 'success')

      if (pendingParking && r.data.user.role === 'user') {
        openBooking(pendingParking)
        setPendingParking(null)
      }
    } catch (e) {
      notify(apiError(e), 'error')
    } finally {
      setBusy(false)
    }
  }

  // Step 1: Request password reset OTP
  const requestResetOTP = async e => {
    e.preventDefault()

    if (resetBusy) return

    if (!resetEmail.trim()) {
      return notify('Please enter your registered email.', 'error')
    }

    setResetBusy(true)

    try {
      await api.post('/auth/forgot-password', {
        email: resetEmail.trim()
      })

      setForgotStep('otp')
      setResetOtp('')

      notify(
        'If your account exists, an OTP has been sent to your email.',
        'success'
      )
    } catch (e) {
      notify(apiError(e), 'error')
    } finally {
      setResetBusy(false)
    }
  }

  // Step 2: Verify OTP
  const verifyResetOTP = async e => {
    e.preventDefault()

    if (resetBusy) return

    if (!/^[0-9]{6}$/.test(resetOtp)) {
      return notify('Enter a valid 6-digit OTP.', 'error')
    }

    setResetBusy(true)

    try {
      const r = await api.post('/auth/verify-reset-otp', {
        email: resetEmail.trim(),
        otp: resetOtp.trim()
      })

      setResetToken(r.data.reset_token)
      setForgotStep('reset')

      notify('OTP verified successfully.', 'success')
    } catch (e) {
      notify(apiError(e), 'error')
    } finally {
      setResetBusy(false)
    }
  }

  // Step 3: Reset password
  const resetPassword = async e => {
    e.preventDefault()

    if (resetBusy) return

    if (newPassword.length < 8 || newPassword.length > 72) {
      return notify('Password must be 8 to 72 characters.', 'error')
    }

    if (newPassword !== confirmPassword) {
      return notify('Passwords do not match.', 'error')
    }

    setResetBusy(true)

    try {
      await api.post('/auth/reset-password', {
        email: resetEmail.trim(),
        reset_token: resetToken,
        new_password: newPassword
      })

      setForgotMode(false)
      setForgotStep('email')
      setRegister(false)
      setShowAuth(true)

      setEmail(resetEmail)
      setPassword('')

      setResetOtp('')
      setResetToken('')
      setNewPassword('')
      setConfirmPassword('')

      notify(
        'Password reset successfully! Please login with your new password.',
        'success'
      )
    } catch (e) {
      notify(apiError(e), 'error')
    } finally {
      setResetBusy(false)
    }
  }

  const backToLogin = () => {
    setForgotMode(false)
    setForgotStep('email')
    setResetOtp('')
    setResetToken('')
    setNewPassword('')
    setConfirmPassword('')
    setRegister(false)
    notify('')
  }

  const logout = () => {
    localStorage.removeItem('easypark_token')
    setUser(null)
    setShowAuth(false)
    setPlaces([])
    setBookings([])
    setChosen(null)
    setPaymentBooking(null)
    notify('Logged out successfully.', 'success')
  }

  const locate = () => {
    if (!navigator.geolocation) {
      return notify('Geolocation is not supported by this browser.', 'error')
    }

    setLocating(true)

    navigator.geolocation.getCurrentPosition(p => {
      const latitude = p.coords.latitude
      const longitude = p.coords.longitude
      const accuracy = Math.round(p.coords.accuracy)

      setLat(String(latitude))
      setLng(String(longitude))
      setLocationAccuracy(accuracy)
      setLocating(false)

      notify(
        `Location detected. Estimated accuracy: ±${accuracy} metres.`,
        accuracy <= 100 ? 'success' : 'info'
      )
    }, e => {
      setLocating(false)

      const message = e.code === 1
        ? 'Location permission denied. Allow precise location in browser settings.'
        : e.code === 2
          ? 'Your device could not determine a location. Turn on device location and try again.'
          : 'Location request timed out. Move near a window or try again.'

      notify(message, 'error')
    }, {
      enableHighAccuracy: true,
      timeout: 30000,
      maximumAge: 0
    })
  }

  const searchParking = async () => {
    if (!Number.isFinite(Number(lat)) || !Number.isFinite(Number(lng))) {
      return notify('Enter valid coordinates.', 'error')
    }

    setBusy(true)

    try {
      const r = await api.get('/parking/nearby', {
        params: {
          lat: Number(lat),
          lng: Number(lng),
          radius_km: 15,
          vehicle_type: vehicle
        }
      })

      setPlaces(r.data)
      notify(`${r.data.length} approved facilities found.`, 'success')
    } catch (e) {
      notify(apiError(e), 'error')
    } finally {
      setBusy(false)
    }
  }

  // Public landing-page search
  const searchLandingParking = async () => {
    setBusy(true)

    try {
      let searchLat = Number(lat)
      let searchLng = Number(lng)

      if (destination.trim()) {
        const url = `https://nominatim.openstreetmap.org/search?format=jsonv2&limit=1&q=${encodeURIComponent(destination.trim())}`

        const response = await fetch(url, {
          headers: { Accept: 'application/json' }
        })

        if (!response.ok) {
          throw new Error('Location search is temporarily unavailable. Try current location instead.')
        }

        const matches = await response.json()

        if (!matches.length) {
          throw new Error('Location not found. Try a nearby landmark or city name.')
        }

        searchLat = Number(matches[0].lat)
        searchLng = Number(matches[0].lon)
      }

      if (!Number.isFinite(searchLat) || !Number.isFinite(searchLng)) {
        throw new Error('Enter a location or use your current location.')
      }

      setLat(String(searchLat))
      setLng(String(searchLng))

      const r = await api.get('/parking/nearby', {
        params: {
          lat: searchLat,
          lng: searchLng,
          radius_km: 15,
          vehicle_type: vehicle
        }
      })

      setPlaces(r.data)

      notify(
        `${r.data.length} nearby parking facilities found.`,
        r.data.length ? 'success' : 'info'
      )

      document.getElementById('landing-results')?.scrollIntoView({
        behavior: 'smooth',
        block: 'start'
      })
    } catch (e) {
      notify(e.message || apiError(e), 'error')
    } finally {
      setBusy(false)
    }
  }

  const reserveFromLanding = parking => {
    if (!user) {
      setPendingParking(parking)
      setRegister(false)
      setForgotMode(false)
      setShowAuth(true)

      notify('Please log in to reserve this parking space.', 'info')
      window.scrollTo({ top: 0, behavior: 'smooth' })
      return
    }

    if (user.role !== 'user') {
      return notify('Please log in with a driver account to reserve parking.', 'error')
    }

    openBooking(parking)

    document.getElementById('landing-results')?.scrollIntoView({
      behavior: 'smooth',
      block: 'start'
    })
  }

  // Load the authenticated QR image for a confirmed booking.
  const loadBookingQr = async booking => {
    if (!booking?.id) return
    setQrLoadingId(booking.id)
    try {
      const response = await api.get(`/bookings/${booking.id}/qr`, {
        responseType: 'blob'
      })
      const url = URL.createObjectURL(response.data)
      setBookingQrUrls(previous => {
        if (previous[booking.id]) URL.revokeObjectURL(previous[booking.id])
        return { ...previous, [booking.id]: url }
      })
    } catch (e) {
      notify(apiError(e), 'error')
    } finally {
      setQrLoadingId('')
    }
  }

  const stopQrScanner = () => {
    if (scannerStreamRef.current) {
      scannerStreamRef.current.getTracks().forEach(track => track.stop())
      scannerStreamRef.current = null
    }
    if (scannerVideoRef.current) scannerVideoRef.current.srcObject = null
    setScannerActive(false)
  }

  const verifyScannedToken = async tokenValue => {
    const token = String(tokenValue || '').trim()
    if (!token || scannerBusy) return
    const matchedBooking = bookings.find(b => b.qr_token === token)
    if (!matchedBooking) {
      setScannerMessage('No matching booking found for this facility. Refresh owner bookings and try again.')
      return
    }
    setScannerBusy(true)
    try {
      const response = await api.post(`/bookings/${matchedBooking.id}/verify`, {
        qr_token: token
      })
      setScannerMessage(response.data.message || 'Entry approved.')
      notify('QR verified. Customer entry approved.', 'success')
      await api.get('/owner/bookings').then(r => setBookings(r.data))
      stopQrScanner()
      setManualQrToken('')
    } catch (e) {
      const errorText = apiError(e)
      setScannerMessage(errorText)
      notify(errorText, 'error')
    } finally {
      setScannerBusy(false)
    }
  }

  const startQrScanner = async () => {
    if (!('BarcodeDetector' in window)) {
      setScannerMessage('This browser does not support built-in QR scanning. Use Chrome on Android or enter the QR token manually.')
      setScannerActive(false)
      return
    }
    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        video: { facingMode: { ideal: 'environment' } },
        audio: false
      })
      scannerStreamRef.current = stream
      setScannerActive(true)
      setScannerMessage('Point the camera at the customer’s EasyPark entry QR.')
      window.setTimeout(async () => {
        const video = scannerVideoRef.current
        if (!video || !scannerStreamRef.current) return
        video.srcObject = stream
        await video.play()
        const detector = new window.BarcodeDetector({ formats: ['qr_code'] })
        const scan = async () => {
          if (!scannerStreamRef.current || !video || video.readyState < 2) return
          try {
            const codes = await detector.detect(video)
            if (codes.length && codes[0].rawValue) {
              await verifyScannedToken(codes[0].rawValue)
              return
            }
          } catch (error) {
            // Continue scanning while the camera is active.
          }
          if (scannerStreamRef.current) window.requestAnimationFrame(scan)
        }
        scan()
      }, 150)
    } catch (e) {
      setScannerMessage('Camera access failed. Allow camera permission and try again.')
    }
  }

  useEffect(() => () => {
    if (scannerStreamRef.current) {
      scannerStreamRef.current.getTracks().forEach(track => track.stop())
    }
  }, [])

  const loadBookings = async () => {
    try {
      const r = await api.get(
        user?.role === 'owner' ? '/owner/bookings' : '/bookings/mine'
      )

      setBookings(r.data)
      notify('Bookings refreshed.', 'success')
    } catch (e) {
      notify(apiError(e), 'error')
    }
  }

  const openBooking = p => {
    const s = new Date(Date.now() + 60 * 60 * 1000)
    s.setMinutes(0, 0, 0)

    const end = new Date(s.getTime() + 2 * 60 * 60 * 1000)

    setChosen(p)
    setStartAt(localDate(s))
    setEndAt(localDate(end))
    setSlots([])
    setSlotId('')

    checkAvailability(p, localDate(s), localDate(end))
  }

  const checkAvailability = async (p = chosen, start = startAt, end = endAt) => {
    if (!p || !start || !end) {
      return notify('Select arrival and departure times.', 'error')
    }

    const s = new Date(start)
    const e = new Date(end)

    if (Number.isNaN(s.getTime()) || Number.isNaN(e.getTime()) || e <= s) {
      return notify('Departure must be after arrival.', 'error')
    }

    if (s <= new Date()) {
      return notify('Arrival must be in the future.', 'error')
    }

    setChecking(true)
    setSlots([])
    setSlotId('')

    try {
      const r = await api.get(`/parking/${p.id}/slots/availability`, {
        params: {
          vehicle_type: vehicle,
          start_at: s.toISOString(),
          end_at: e.toISOString()
        }
      })

      setSlots(r.data)

      const count = r.data.filter(x => x.available).length

      notify(
        count ? `${count} slots available. Select one.` : 'No slots available for this period.',
        count ? 'success' : 'error'
      )
    } catch (e) {
      notify(apiError(e), 'error')
    } finally {
      setChecking(false)
    }
  }

  const confirmBooking = async () => {
    if (!chosen || !slotId) {
      return notify('Select an available slot.', 'error')
    }

    const s = new Date(startAt)
    const e = new Date(endAt)

    if (s <= new Date() || e <= s) {
      return notify('Select a valid future parking period.', 'error')
    }

    setConfirming(true)

    try {
      const r = await api.post('/bookings', {
        parking_id: chosen.id,
        slot_id: slotId,
        vehicle_type: vehicle,
        start_at: s.toISOString(),
        end_at: e.toISOString(),
        payment_mode: chosen.free_parking ? 'free' : 'static_upi'
      })

      if (Number(r.data.amount) > 0) {
        setPaymentBooking(r.data)
        setUtr('')
        notify('Booking created. Scan the QR and complete your UPI payment.', 'success')
      } else {
        notify('Free booking confirmed successfully.', 'success')

        const mine = await api.get('/bookings/mine')
        setBookings(mine.data)
      }

      setChosen(null)
      setSlots([])
      setSlotId('')
    } catch (e) {
      if (e.response?.status === 409) {
        notify('This slot was just booked by another user. Checking availability again.', 'error')
        await checkAvailability(chosen, startAt, endAt)
      } else {
        notify(apiError(e), 'error')
      }
    } finally {
      setConfirming(false)
    }
  }

  const submitUPIPayment = async () => {
    if (!paymentBooking) return

    if (!/^[A-Za-z0-9]{8,30}$/.test(utr.trim())) {
      return notify('Enter a valid 8-30 character UPI transaction ID.', 'error')
    }

    setSubmittingPayment(true)

    try {
      await api.post(`/bookings/${paymentBooking.id}/payment`, {
        utr: utr.trim()
      })

      setPaymentBooking(null)
      setUtr('')

      notify('Payment details submitted. Your booking is awaiting admin verification.', 'success')

      const mine = await api.get('/bookings/mine')
      setBookings(mine.data)
    } catch (e) {
      notify(apiError(e), 'error')
    } finally {
      setSubmittingPayment(false)
    }
  }

  const loadPendingPayments = async () => {
    try {
      const r = await api.get('/admin/payments/pending')
      setPendingPayments(r.data)
      notify(`${r.data.length} payment(s) awaiting verification.`, 'success')
    } catch (e) {
      notify(apiError(e), 'error')
    }
  }

  const decidePayment = async (id, decision) => {
    try {
      await api.post(`/admin/payments/${id}/decision`, { decision })

      notify(
        decision === 'approved'
          ? 'Payment verified. Booking confirmed.'
          : 'Payment rejected.',
        'success'
      )

      await loadPendingPayments()
    } catch (e) {
      notify(apiError(e), 'error')
    }
  }

  const submitFacility = async e => {
    e.preventDefault()

    try {
      await api.post('/parking', {
        ...facility,
        latitude: Number(facility.latitude),
        longitude: Number(facility.longitude),
        price_per_hour: Number(facility.price_per_hour)
      })

      notify('Facility submitted for admin approval.', 'success')
    } catch (e) {
      notify(apiError(e), 'error')
    }
  }

  const addSlots = async e => {
    e.preventDefault()

    try {
      const r = await api.get('/parking/mine')

      if (!r.data.length) {
        return notify('Register a facility first.', 'error')
      }

      await api.post(`/parking/${r.data[0].id}/slots`, slotForm)
      notify('Parking slots created.', 'success')
    } catch (e) {
      notify(apiError(e), 'error')
    }
  }

  const loadPending = async () => {
    try {
      const r = await api.get('/admin/parking/pending')
      setPending(r.data)
    } catch (e) {
      notify(apiError(e), 'error')
    }
  }

  const decide = async (id, decision) => {
    try {
      await api.post(`/admin/parking/${id}/decision`, {
        decision,
        note: ''
      })

      notify(`Facility ${decision}.`, 'success')
      await Promise.all([loadPending(), loadAllFacilities(), loadAdminSummary()])
    } catch (e) {
      notify(apiError(e), 'error')
    }
  }

  // Admin can inspect every facility, regardless of approval status.
  const loadAllFacilities = async () => {
    setFacilitiesLoading(true)
    try {
      const r = await api.get('/admin/parking')
      setAllFacilities(Array.isArray(r.data) ? r.data : [])
    } catch (e) {
      notify(apiError(e), 'error')
    } finally {
      setFacilitiesLoading(false)
    }
  }

  const loadAdminSummary = async () => {
    try {
      const r = await api.get('/admin/summary')
      setAdminSummary(r.data)
    } catch (e) {
      notify(apiError(e), 'error')
    }
  }

  const deleteFacility = async parking => {
    const facilityName = parking.name || 'this parking facility'
    const confirmed = window.confirm(
      `Are you sure you want to permanently delete "${facilityName}"?\n\nIts parking slots will also be deleted. This action cannot be undone.\n\nFacilities with active bookings cannot be deleted.`
    )
    if (!confirmed) return

    setDeletingFacilityId(parking.id)
    try {
      const r = await api.delete(`/admin/parking/${parking.id}`)
      notify(r.data?.message || 'Parking facility deleted successfully.', 'success')
      await Promise.all([loadAllFacilities(), loadAdminSummary(), loadPending()])
    } catch (e) {
      // HTTP 409 is returned by the backend when active bookings prevent deletion.
      notify(apiError(e), 'error')
    } finally {
      setDeletingFacilityId('')
    }
  }

  useEffect(() => {
    if (user?.role === 'admin') {
      loadAllFacilities()
      loadAdminSummary()
      loadPending()
      loadPendingPayments()
    } else {
      setAllFacilities([])
      setAdminSummary(null)
    }
  }, [user?.role])

  const navigateLandingSection = sectionId => event => {
    event.preventDefault()

    if (!user && showAuth) {
      setShowAuth(false)

      window.setTimeout(() => {
        document.getElementById(sectionId)?.scrollIntoView({
          behavior: 'smooth',
          block: 'start'
        })
      }, 100)
    } else {
      document.getElementById(sectionId)?.scrollIntoView({
        behavior: 'smooth',
        block: 'start'
      })
    }
  }

  const styles = {
    page: {
      minHeight: '100vh',
      background: '#f5f7f6',
      color: '#24332d',
      fontFamily: 'Inter, system-ui, sans-serif'
    },
    nav: {
      display: 'flex',
      alignItems: 'center',
      justifyContent: 'space-between',
      gap: 20,
      padding: '18px clamp(20px, 6vw, 88px)',
      borderBottom: '1px solid #e3e9e5',
      position: 'sticky',
      top: 0,
      zIndex: 20,
      background: 'rgba(255,255,255,.96)',
      backdropFilter: 'blur(14px)'
    },
    logo: {
      fontSize: 27,
      fontWeight: 800,
      letterSpacing: '-1px',
      color: '#24332d'
    },
    green: { color: '#648b75' },
    navLink: {
      color: '#52645a',
      textDecoration: 'none',
      fontSize: 14
    },
    primary: {
      display: 'inline-flex',
      alignItems: 'center',
      justifyContent: 'center',
      gap: 9,
      background: '#789b85',
      color: '#ffffff',
      padding: '13px 21px',
      borderRadius: 10,
      textDecoration: 'none',
      border: 0,
      fontWeight: 800,
      cursor: 'pointer'
    },
    secondary: {
      display: 'inline-flex',
      alignItems: 'center',
      justifyContent: 'center',
      color: '#405449',
      padding: '12px 20px',
      borderRadius: 10,
      textDecoration: 'none',
      border: '1px solid #cbd8cf',
      background: '#ffffff',
      cursor: 'pointer',
      fontWeight: 600
    },
    section: {
      padding: 'clamp(55px, 8vw, 105px) clamp(20px, 6vw, 88px)'
    },
    muted: {
      color: '#65766c',
      lineHeight: 1.8
    },
    panel: {
      background: '#ffffff',
      border: '1px solid #e1e8e3',
      borderRadius: 18,
      padding: 24
    },
    input: {
      width: '100%',
      boxSizing: 'border-box',
      padding: '14px 15px',
      background: '#ffffff',
      border: '1px solid #d5dfd8',
      borderRadius: 9,
      color: '#24332d',
      marginTop: 8
    },
    feature: {
      background: '#ffffff',
      border: '1px solid #e1e8e3',
      borderRadius: 16,
      padding: 25
    }
  }

  return <main style={styles.page}>
    <header style={styles.nav}>
      <a
        href="#home"
        onClick={navigateLandingSection('home')}
        style={{ ...styles.logo, textDecoration: 'none' }}
      >
        Easy<span style={styles.green}>Park</span>
      </a>

      <nav style={{ display: 'flex', alignItems: 'center', gap: 27 }}>
        <a href="#home" onClick={navigateLandingSection('home')} style={styles.navLink}>Home</a>
        <a href="#features" onClick={navigateLandingSection('features')} style={styles.navLink}>Features</a>
        <a href="#how" onClick={navigateLandingSection('how')} style={styles.navLink}>How It Works</a>
        <a href="#about" onClick={navigateLandingSection('about')} style={styles.navLink}>About</a>
      </nav>

      <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
        {user ? (
          <div style={{ display: 'flex', alignItems: 'center', gap: 12, color: '#52645a' }}>
            <span>{user.name} · {user.role}</span>
            <button style={styles.secondary} onClick={logout}>Logout</button>
          </div>
        ) : (
          <>
            <button
              style={styles.secondary}
              onClick={() => {
                setRegister(false)
                setForgotMode(false)
                setShowAuth(true)
                notify('')
              }}
            >
              Login
            </button>

            <button
              style={styles.primary}
              onClick={() => {
                setRegister(true)
                setForgotMode(false)
                setShowAuth(true)
                notify('')
              }}
            >
              Sign Up
            </button>
          </>
        )}
      </div>
    </header>

    {message && (
      <div
        className={`notice ${kind}`}
        role="alert"
        aria-live="polite"
        style={{
          position: 'fixed',
          bottom: 24,
          right: 24,
          zIndex: 9999,
          width: 'min(420px, calc(100vw - 32px))',
          margin: 0,
          padding: '16px 20px',
          borderRadius: 12,
          boxShadow: '0 12px 32px rgba(25, 45, 35, .18)',
          border: '1px solid rgba(36, 51, 45, .12)',
          background: kind === 'error'
            ? '#fee2e2'
            : kind === 'success'
              ? '#dcfce7'
              : '#e0f2fe',
          color: kind === 'error'
            ? '#991b1b'
            : kind === 'success'
              ? '#166534'
              : '#075985',
          fontWeight: 600,
          lineHeight: 1.5
        }}
      >
        {message}
      </div>
    )}

    {!user ? (
      showAuth ? (
        <section className="auth-screen" style={{ ...styles.section, maxWidth: 520, margin: '0 auto' }}>
          <div className="auth-card" style={styles.panel}>

            {forgotMode ? (
              <>
                <button
                  type="button"
                  style={{ ...styles.secondary, marginBottom: 20 }}
                  onClick={backToLogin}
                >
                  ← Back to Login
                </button>

                <h1 style={{ fontSize: 30, margin: '0 0 8px' }}>
                  {forgotStep === 'email'
                    ? 'Forgot Password?'
                    : forgotStep === 'otp'
                      ? 'Verify Your Email'
                      : 'Create New Password'}
                </h1>

                <p style={styles.muted}>
                  {forgotStep === 'email'
                    ? 'Enter your registered email address. We will send you a password reset OTP.'
                    : forgotStep === 'otp'
                      ? `Enter the 6-digit OTP sent to ${resetEmail}.`
                      : 'Your email has been verified. Enter your new password below.'}
                </p>

                {forgotStep === 'email' && (
                  <form
                    onSubmit={requestResetOTP}
                    style={{ display: 'grid', gap: 16, marginTop: 25 }}
                  >
                    <label>
                      Registered Email
                      <input
                        style={styles.input}
                        type="email"
                        value={resetEmail}
                        onChange={e => setResetEmail(e.target.value)}
                        placeholder="Enter your registered email"
                        required
                      />
                    </label>

                    <button style={styles.primary} disabled={resetBusy}>
                      {resetBusy ? 'Sending OTP...' : 'Send OTP'}
                    </button>
                  </form>
                )}

                {forgotStep === 'otp' && (
                  <form
                    onSubmit={verifyResetOTP}
                    style={{ display: 'grid', gap: 16, marginTop: 25 }}
                  >
                    <label>
                      6-Digit OTP
                      <input
                        style={styles.input}
                        type="text"
                        inputMode="numeric"
                        autoComplete="one-time-code"
                        maxLength="6"
                        pattern="[0-9]{6}"
                        value={resetOtp}
                        onChange={e => setResetOtp(
                          e.target.value.replace(/\D/g, '').slice(0, 6)
                        )}
                        placeholder="Enter OTP"
                        required
                      />
                    </label>

                    <button
                      style={styles.primary}
                      disabled={resetBusy || resetOtp.length !== 6}
                    >
                      {resetBusy ? 'Verifying...' : 'Verify OTP'}
                    </button>

                    <button
                      type="button"
                      style={styles.secondary}
                      onClick={() => {
                        setForgotStep('email')
                        setResetOtp('')
                      }}
                    >
                      Change Email
                    </button>
                  </form>
                )}

                {forgotStep === 'reset' && (
                  <form
                    onSubmit={resetPassword}
                    style={{ display: 'grid', gap: 16, marginTop: 25 }}
                  >
                    <label>
                      New Password
                      <input
                        style={styles.input}
                        type="password"
                        autoComplete="new-password"
                        value={newPassword}
                        onChange={e => setNewPassword(e.target.value)}
                        minLength="8"
                        maxLength="72"
                        placeholder="Enter new password"
                        required
                      />
                    </label>

                    <label>
                      Confirm New Password
                      <input
                        style={styles.input}
                        type="password"
                        autoComplete="new-password"
                        value={confirmPassword}
                        onChange={e => setConfirmPassword(e.target.value)}
                        minLength="8"
                        maxLength="72"
                        placeholder="Confirm new password"
                        required
                      />
                    </label>

                    <button style={styles.primary} disabled={resetBusy}>
                      {resetBusy ? 'Resetting Password...' : 'Reset Password'}
                    </button>
                  </form>
                )}
              </>
            ) : (
              <>
                <button
                  style={{ ...styles.secondary, marginBottom: 20 }}
                  onClick={() => {
                    setShowAuth(false)
                    setPassword('')
                    notify('')
                  }}
                >
                  ← Back to Home
                </button>

                <h1 style={{ fontSize: 32, margin: '0 0 8px' }}>
                  {register ? 'Create your EasyPark account' : 'Welcome back'}
                </h1>

                <p style={styles.muted}>
                  {register
                    ? 'Sign up to discover and reserve parking spaces.'
                    : 'Login to continue to your EasyPark account.'}
                </p>

                <form
                  onSubmit={auth}
                  style={{ display: 'grid', gap: 15, marginTop: 24 }}
                >
                  {register && (
                    <>
                      <label>
                        Name
                        <input
                          style={styles.input}
                          value={name}
                          onChange={e => setName(e.target.value)}
                          minLength="2"
                          required
                        />
                      </label>

                      <label>
                        Account type
                        <select
                          style={styles.input}
                          value={role}
                          onChange={e => setRole(e.target.value)}
                        >
                          <option value="user">Driver</option>
                          <option value="owner">Parking owner</option>
                        </select>
                      </label>
                    </>
                  )}

                  <label>
                    Email
                    <input
                      style={styles.input}
                      type="email"
                      value={email}
                      onChange={e => setEmail(e.target.value)}
                      required
                    />
                  </label>

                  <label>
                    Password
                    <input
                      style={styles.input}
                      type="password"
                      value={password}
                      onChange={e => setPassword(e.target.value)}
                      minLength="8"
                      maxLength="72"
                      required
                    />
                  </label>

                  {!register && (
                    <div style={{ textAlign: 'right', marginTop: -7 }}>
                      <button
                        type="button"
                        style={{
                          border: 0,
                          background: 'none',
                          color: '#648b75',
                          fontWeight: 700,
                          cursor: 'pointer'
                        }}
                        onClick={() => {
                          setResetEmail(email)
                          setForgotMode(true)
                          setForgotStep('email')
                          setResetOtp('')
                          setResetToken('')
                          setNewPassword('')
                          setConfirmPassword('')
                          notify('')
                        }}
                      >
                        Forgot Password?
                      </button>
                    </div>
                  )}

                  <button style={styles.primary} disabled={busy}>
                    {busy
                      ? 'Please wait...'
                      : register
                        ? 'Create Account'
                        : 'Login'}
                  </button>
                </form>

                {/* Google Sign-In button: login screen only */}
                {!register && (
                  <>
                    <div
                      style={{
                        display: 'flex',
                        alignItems: 'center',
                        gap: 12,
                        margin: '22px 0',
                        color: '#829087',
                        fontSize: 13
                      }}
                    >
                      <span style={{ flex: 1, height: 1, background: '#e1e8e3' }} />
                      <span>OR</span>
                      <span style={{ flex: 1, height: 1, background: '#e1e8e3' }} />
                    </div>

                    <div
                      className="google-button-wrap"
                      ref={googleButtonRef}
                      style={{
                        display: 'flex',
                        justifyContent: 'center',
                        minHeight: 42,
                        width: '100%',
                        overflow: 'hidden'
                      }}
                    />

                    {googleBusy && (
                      <p style={{ ...styles.muted, textAlign: 'center' }}>
                        Signing in with Google...
                      </p>
                    )}

                    {!GOOGLE_CLIENT_ID && (
                      <p style={{ color: '#b91c1c', fontSize: 12, textAlign: 'center' }}>
                        Google Sign-In is not configured. Check your frontend .env file.
                      </p>
                    )}
                  </>
                )}

                <p
                  style={{ ...styles.muted, cursor: 'pointer', marginTop: 20 }}
                  onClick={() => {
                    setRegister(!register)
                    setPassword('')
                    notify('')
                  }}
                >
                  {register
                    ? 'Already registered? Login'
                    : 'New to EasyPark? Create an account'}
                </p>

                <small style={styles.muted}>
                  Admin credentials are configured in backend/.env.
                </small>
              </>
            )}
          </div>
        </section>
      ) : (
        <>
          {/* LANDING PAGE */}
          <section
            id="home"
            style={{
              ...styles.section,
              display: 'grid',
              gridTemplateColumns: 'repeat(auto-fit, minmax(min(100%, 390px), 1fr))',
              alignItems: 'center',
              gap: 55
            }}
          >
            <div>
              <div
                style={{
                  display: 'inline-block',
                  color: '#557b64',
                  background: '#eaf1ec',
                  border: '1px solid #d5e2d8',
                  borderRadius: 30,
                  padding: '9px 15px',
                  fontSize: 13,
                  marginBottom: 24
                }}
              >
                📍 SMART PARKING MADE SIMPLE
              </div>

              <h1
                style={{
                  fontSize: 'clamp(43px, 6vw, 70px)',
                  lineHeight: 1.08,
                  letterSpacing: '-2px',
                  margin: '0 0 22px',
                  fontWeight: 850
                }}
              >
                Find Your Spot.<br />
                <span style={styles.green}>Park with Ease.</span>
              </h1>

              <p style={{ ...styles.muted, fontSize: 17, maxWidth: 570 }}>
                Stop wasting time searching for parking. Discover nearby parking spaces, compare prices and reserve your spot before you arrive.
              </p>

              <div style={{ display: 'flex', flexWrap: 'wrap', gap: 13, marginTop: 30 }}>
                <button
                  style={styles.primary}
                  onClick={() => document.getElementById('landing-search')?.scrollIntoView({
                    behavior: 'smooth',
                    block: 'center'
                  })}
                >
                  Find Parking <span>→</span>
                </button>

                <a href="#how" style={styles.secondary}>How It Works</a>
              </div>

              <div
                style={{
                  display: 'flex',
                  flexWrap: 'wrap',
                  gap: 22,
                  marginTop: 32,
                  color: '#65766c',
                  fontSize: 13
                }}
              >
                <span>✓ Advance Reservations</span>
                <span>✓ Live Slot Availability</span>
                <span>✓ Cars & Two-Wheelers</span>
              </div>
            </div>

            <div style={{ position: 'relative' }}>
              <div
                style={{
                  position: 'absolute',
                  inset: -18,
                  background: 'rgba(120,155,133,.16)',
                  filter: 'blur(45px)',
                  borderRadius: '50%'
                }}
              />

              <div
                style={{
                  position: 'relative',
                  borderRadius: 24,
                  overflow: 'hidden',
                  border: '1px solid #dce5df',
                  boxShadow: '0 18px 45px rgba(35,55,43,.12)'
                }}
              >
                <img
                  src="https://images.unsplash.com/photo-1590674899484-d5640e854abe?w=1200"
                  alt="Modern parking garage"
                  style={{
                    display: 'block',
                    width: '100%',
                    height: 430,
                    objectFit: 'cover'
                  }}
                />

                <div
                  style={{
                    position: 'absolute',
                    inset: 0,
                    background: 'linear-gradient(0deg, rgba(28,43,34,.72), transparent 65%)'
                  }}
                />

                <div
                  style={{
                    position: 'absolute',
                    bottom: 22,
                    left: 22,
                    right: 22,
                    background: 'rgba(255,255,255,.94)',
                    color: '#24332d',
                    border: '1px solid #e1e8e3',
                    borderRadius: 14,
                    padding: 18
                  }}
                >
                  <small style={styles.muted}>YOUR NEXT PARKING SPOT</small>
                  <h3 style={{ margin: '6px 0 0', fontSize: 21 }}>
                    A better way to park starts here.
                  </h3>
                </div>
              </div>
            </div>
          </section>

          <section id="landing-search" style={{ padding: '0 clamp(20px, 6vw, 88px) 35px' }}>
            <div
              style={{
                ...styles.panel,
                display: 'grid',
                gridTemplateColumns: 'repeat(auto-fit, minmax(190px, 1fr))',
                gap: 18,
                alignItems: 'end'
              }}
            >
              <div>
                <label style={styles.muted}>Where do you want to park?</label>
                <input
                  style={styles.input}
                  type="text"
                  placeholder="Enter a city, area or landmark"
                  value={destination}
                  onChange={e => setDestination(e.target.value)}
                  onKeyDown={e => {
                    if (e.key === 'Enter') searchLandingParking()
                  }}
                />

                <button
                  type="button"
                  style={{ ...styles.secondary, marginTop: 8, width: '100%' }}
                  onClick={locate}
                  disabled={locating}
                >
                  {locating ? 'Detecting location...' : '📍 Use my current location'}
                </button>
              </div>

              <div>
                <label style={styles.muted}>Vehicle type</label>
                <select
                  style={styles.input}
                  value={vehicle}
                  onChange={e => setVehicle(e.target.value)}
                >
                  <option value="car">Car</option>
                  <option value="two_wheeler">Two-wheeler</option>
                </select>
              </div>

              <button
                style={styles.primary}
                onClick={searchLandingParking}
                disabled={busy}
              >
                {busy ? 'Searching...' : 'Search Parking →'}
              </button>
            </div>
          </section>

          {places.length > 0 && (
            <section
              id="landing-results"
              style={{ padding: '25px clamp(20px, 6vw, 88px) 65px' }}
            >
              <div
                style={{
                  display: 'flex',
                  justifyContent: 'space-between',
                  alignItems: 'center',
                  gap: 12,
                  flexWrap: 'wrap',
                  marginBottom: 18
                }}
              >
                <div>
                  <h2 style={{ marginBottom: 5 }}>Nearby parking locations</h2>
                  <p style={styles.muted}>
                    Compare availability and prices. Login is only needed when you reserve.
                  </p>
                </div>

                <span style={{ color: '#65766c' }}>{places.length} result(s)</span>
              </div>

              <div
                style={{
                  display: 'grid',
                  gridTemplateColumns: 'repeat(auto-fit, minmax(250px, 1fr))',
                  gap: 16
                }}
              >
                {places.map(p => (
                  <article key={p.id} style={styles.feature}>
                    <h3 style={{ marginTop: 0, color: '#24332d' }}>{p.name}</h3>
                    <p style={styles.muted}>{p.address}</p>
                    <p style={{ color: '#52645a' }}>
                      {p.distance_m ?? '—'} m away · {p.available_slots ?? 0} available slots
                    </p>
                    <p style={{ color: '#24332d', fontWeight: 700 }}>
                      {p.free_parking ? 'Free parking' : `₹${p.price_per_hour}/hour`}
                    </p>
                    <button style={styles.primary} onClick={() => reserveFromLanding(p)}>
                      Book Now →
                    </button>
                  </article>
                ))}
              </div>
            </section>
          )}

          <section id="features" style={{ ...styles.section, background: '#edf2ee' }}>
            <div style={{ textAlign: 'center', marginBottom: 45 }}>
              <p style={{ ...styles.green, letterSpacing: 3, fontSize: 12, fontWeight: 800 }}>
                WHY EASYPARK?
              </p>
              <h2 style={{ fontSize: 'clamp(30px, 4vw, 45px)', margin: '12px 0' }}>
                Parking Without the Hassle
              </h2>
              <p style={styles.muted}>
                Everything you need for a smarter parking experience.
              </p>
            </div>

            <div
              style={{
                display: 'grid',
                gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))',
                gap: 18
              }}
            >
              {[
                ['📍', 'Nearby Parking', 'Discover parking spaces close to your destination.'],
                ['🕒', 'Advance Booking', 'Reserve your parking slot before reaching.'],
                ['🛡️', 'Secure Booking', 'Enjoy a simple and reliable reservation process.'],
                ['🧭', 'Easy Navigation', 'Find parking locations with ease.']
              ].map(([icon, title, desc]) => (
                <article key={title} style={styles.feature}>
                  <div style={{ fontSize: 29 }}>{icon}</div>
                  <h3 style={{ fontSize: 19, margin: '17px 0 8px' }}>{title}</h3>
                  <p style={styles.muted}>{desc}</p>
                </article>
              ))}
            </div>
          </section>

          <section id="how" style={styles.section}>
            <div style={{ textAlign: 'center', marginBottom: 45 }}>
              <p style={{ ...styles.green, letterSpacing: 3, fontSize: 12, fontWeight: 800 }}>
                SIMPLE PROCESS
              </p>
              <h2 style={{ fontSize: 39, margin: '12px 0' }}>How EasyPark Works</h2>
            </div>

            <div
              style={{
                display: 'grid',
                gridTemplateColumns: 'repeat(auto-fit, minmax(200px, 1fr))',
                gap: 30
              }}
            >
              {[
                ['01', 'Search Location', 'Enter your destination and find nearby parking.'],
                ['02', 'Choose Parking', 'Compare available parking spaces and prices.'],
                ['03', 'Reserve Slot', 'Select your time and reserve your parking space.'],
                ['04', 'Park & Enjoy', 'Arrive at your reserved parking spot hassle-free.']
              ].map(([number, title, desc]) => (
                <div key={number}>
                  <div style={{ color: '#648b75', fontSize: 37, fontWeight: 850 }}>
                    {number}
                  </div>
                  <h3>{title}</h3>
                  <p style={styles.muted}>{desc}</p>
                </div>
              ))}
            </div>
          </section>

          <section id="about" style={{ padding: '0 clamp(20px, 6vw, 88px) 85px' }}>
            <div
              style={{
                background: 'linear-gradient(110deg, #e3ece5, #d5e3d9)',
                color: '#24332d',
                borderRadius: 22,
                padding: 'clamp(30px, 6vw, 65px)',
                textAlign: 'center'
              }}
            >
              <h2 style={{ fontSize: 'clamp(30px, 4vw, 46px)', margin: 0 }}>
                Your Parking Spot Is Waiting!
              </h2>

              <p style={{ maxWidth: 650, margin: '17px auto 25px', lineHeight: 1.7 }}>
                EasyPark helps drivers find and reserve parking spaces near malls, hospitals, offices and busy commercial areas.
              </p>

              <button
                style={{ ...styles.primary, background: '#557b64', color: '#ffffff' }}
                onClick={() => {
                  setRegister(true)
                  setForgotMode(false)
                  setShowAuth(true)
                }}
              >
                Get Started →
              </button>
            </div>
          </section>
        </>
      )
    ) : (
      <>
        {/* DRIVER DASHBOARD */}
        {user.role === 'user' && (
          <>
            <section className="panel">
              <h2>Find parking near a location</h2>

              <div className="grid">
                <label>
                  Latitude
                  <input
                    type="number"
                    step="any"
                    value={lat}
                    onChange={e => setLat(e.target.value)}
                  />
                </label>

                <label>
                  Longitude
                  <input
                    type="number"
                    step="any"
                    value={lng}
                    onChange={e => setLng(e.target.value)}
                  />
                </label>

                <label>
                  Vehicle
                  <select
                    value={vehicle}
                    onChange={e => {
                      setVehicle(e.target.value)
                      setChosen(null)
                    }}
                  >
                    <option value="car">Car</option>
                    <option value="two_wheeler">Two-wheeler</option>
                  </select>
                </label>
              </div>

              <button
                className="location-button"
                onClick={locate}
                disabled={locating}
              >
                {locating ? 'Detecting location...' : '📍 Use my current location'}
              </button>

              {locationAccuracy !== null && (
                <p className="location-accuracy">
                  Estimated location accuracy: ±{locationAccuracy} metres.
                  {locationAccuracy > 100
                    ? ' Your device may be using approximate location; enable precise location or try outdoors.'
                    : ' Location accuracy is good.'}
                </p>
              )}

              <button className="primary" onClick={searchParking} disabled={busy}>
                {busy ? 'Searching...' : 'Search nearby'}
              </button>
            </section>

            <section className="panel">
              <h2>Approved parking facilities</h2>

              <div className="map">
                <MapContainer
                  center={[Number(lat), Number(lng)]}
                  zoom={13}
                  scrollWheelZoom
                >
                  <MapCenterUpdater lat={lat} lng={lng} />

                  <TileLayer
                    attribution="&copy; OpenStreetMap contributors"
                    url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
                  />

                  <Marker position={[Number(lat), Number(lng)]}>
                    <Popup>Search location</Popup>
                  </Marker>

                  {places
                    .filter(p => p.coordinates?.length === 2)
                    .map(p => (
                      <Marker
                        key={p.id}
                        position={[p.coordinates[1], p.coordinates[0]]}
                      >
                        <Popup>
                          <b>{p.name}</b>
                          <br />
                          {p.address}
                          <br />
                          Slots: {p.available_slots}
                          <br />
                          <button onClick={() => openBooking(p)}>Reserve</button>
                        </Popup>
                      </Marker>
                    ))}
                </MapContainer>
              </div>

              {places.map(p => (
                <article className="item" key={p.id}>
                  <div>
                    <b>{p.name}</b>
                    <p>{p.address}</p>
                    <small>
                      {p.distance_m} m · {p.available_slots} slots ·
                      {p.free_parking ? 'Free' : `₹${p.price_per_hour}/hour`}
                    </small>
                  </div>
                  <button onClick={() => openBooking(p)}>Reserve</button>
                </article>
              ))}

              {chosen && (
                <div className="booking-panel">
                  <h2>Reserve: {chosen.name}</h2>

                  <div className="grid">
                    <label>
                      Arrival date and time
                      <input
                        type="datetime-local"
                        value={startAt}
                        onChange={e => setStartAt(e.target.value)}
                      />
                    </label>

                    <label>
                      Departure date and time
                      <input
                        type="datetime-local"
                        value={endAt}
                        min={startAt}
                        onChange={e => setEndAt(e.target.value)}
                      />
                    </label>
                  </div>

                  <button
                    className="primary"
                    disabled={checking}
                    onClick={() => checkAvailability()}
                  >
                    {checking ? 'Checking...' : 'Check available slots'}
                  </button>

                  <h3>Choose a slot</h3>

                  <div className="slot-grid">
                    {slots.map(s => (
                      <button
                        key={s.id}
                        disabled={!s.available}
                        className={`slot ${
                          !s.available
                            ? 'booked'
                            : slotId === s.id
                              ? 'selected'
                              : 'available'
                        }`}
                        onClick={() => setSlotId(s.id)}
                      >
                        {s.label}
                        <small>{s.available ? 'Available' : 'Booked'}</small>
                      </button>
                    ))}
                  </div>

                  <p>
                    {slots.filter(s => s.available).length} of {slots.length} available
                  </p>

                  <div className="booking-actions">
                    <button
                      className="primary"
                      disabled={!slotId || confirming}
                      onClick={confirmBooking}
                    >
                      {confirming ? 'Creating booking...' : 'Continue to payment'}
                    </button>

                    <button
                      onClick={() => {
                        setChosen(null)
                        setSlots([])
                        setSlotId('')
                      }}
                    >
                      Cancel
                    </button>
                  </div>

                  {!chosen.free_parking && (
                    <small>
                      After booking, scan the static UPI QR and submit your transaction ID for admin verification.
                    </small>
                  )}
                </div>
              )}
            </section>

            {paymentBooking && (
              <section className="panel payment-panel">
                <h2>Complete UPI Payment</h2>
                <h3>Amount to pay: ₹{Number(paymentBooking.amount).toFixed(2)}</h3>
                <p>Scan this PhonePe QR code using PhonePe or another UPI app.</p>

                <img
                  src="/upi-qr.jpeg"
                  alt="PhonePe UPI QR code"
                  style={{
                    width: 260,
                    maxWidth: '100%',
                    display: 'block',
                    margin: '20px auto',
                    borderRadius: 10
                  }}
                />

                <label>
                  UPI Transaction ID / UTR
                  <input
                    value={utr}
                    onChange={e => setUtr(e.target.value)}
                    placeholder="Enter the UPI transaction ID"
                    maxLength="30"
                  />
                </label>

                <button
                  className="primary"
                  onClick={submitUPIPayment}
                  disabled={submittingPayment || !utr.trim()}
                >
                  {submittingPayment ? 'Submitting...' : 'Submit payment details'}
                </button>

                <small>
                  Keep your UPI receipt. Your booking is not confirmed until an administrator verifies the payment.
                </small>
              </section>
            )}

            <section className="panel">
              <h2>My reservations</h2>
              <button onClick={loadBookings}>Refresh bookings</button>

              {bookings.map(b => (
                <article className="item booking-entry-card" key={b.id}>
                  <div style={{ minWidth: 0, flex: 1 }}>
                    <b>{b.parking_name || 'Parking reservation'}</b>
                    <p>{b.parking_address || ''}</p>
                    <p>
                      {b.status} · ₹{b.amount} · Payment: {b.payment_status || 'unknown'}
                    </p>
                    <small>
                      {b.start_at ? new Date(b.start_at).toLocaleString() : ''}
                      {b.end_at ? ` – ${new Date(b.end_at).toLocaleString()}` : ''}
                    </small>
                    {b.utr && <p><small>UTR: {b.utr}</small></p>}
                    {['confirmed', 'checked_in'].includes(b.status) && (
                      <div style={{ marginTop: 12 }}>
                        <button
                          className="primary"
                          onClick={() => loadBookingQr(b)}
                          disabled={qrLoadingId === b.id}
                        >
                          {qrLoadingId === b.id ? 'Loading entry pass...' : bookingQrUrls[b.id] ? 'Refresh entry QR' : 'View entry QR pass'}
                        </button>
                        {bookingQrUrls[b.id] && (
                          <div className="entry-pass-card" style={{ marginTop: 14, padding: 16, border: '1px solid #dce8df', borderRadius: 14, maxWidth: 360, background: '#f8fbf8' }}>
                            <h3 style={{ marginTop: 0 }}>EasyPark Entry Pass</h3>
                            <img src={bookingQrUrls[b.id]} alt={`Entry QR for booking ${b.id}`} style={{ width: 220, maxWidth: '100%', display: 'block', margin: '10px auto' }} />
                            <p><b>Booking ID:</b> {b.id}</p>
                            <p><b>Parking:</b> {b.parking_name || '—'}</p>
                            <p><b>Vehicle:</b> {b.vehicle_type || '—'}</p>
                            <p><b>Status:</b> {b.status === 'checked_in' ? 'Already checked in' : 'Confirmed'}</p>
                            <small>Show this QR to the parking attendant at the entrance. It can be used once.</small>
                          </div>
                        )}
                      </div>
                    )}
                    {b.status === 'pending_payment' && <small>Your booking QR will be available after payment verification.</small>}
                  </div>
                </article>
              ))}
            </section>
          </>
        )}

        {/* OWNER DASHBOARD */}
        {user.role === 'owner' && (
          <>
            <section className="panel">
              <h2>Register parking facility</h2>

              <form className="grid" onSubmit={submitFacility}>
                {[
                  'name',
                  'address',
                  'latitude',
                  'longitude',
                  'description',
                  'price_per_hour'
                ].map(k => (
                  <label key={k}>
                    {k.replaceAll('_', ' ')}
                    <input
                      value={facility[k]}
                      required={['name', 'address', 'latitude', 'longitude'].includes(k)}
                      onChange={e => setFacility({
                        ...facility,
                        [k]: e.target.value
                      })}
                    />
                  </label>
                ))}

                <label className="check-label">
                  <input
                    type="checkbox"
                    checked={facility.free_parking}
                    onChange={e => setFacility({
                      ...facility,
                      free_parking: e.target.checked
                    })}
                  />
                  Free parking
                </label>

                <button className="primary">Submit for approval</button>
              </form>
            </section>

            <section className="panel">
              <h2>Add slots to latest facility</h2>

              <form className="grid" onSubmit={addSlots}>
                <label>
                  Vehicle
                  <select
                    value={slotForm.vehicle_type}
                    onChange={e => setSlotForm({
                      ...slotForm,
                      vehicle_type: e.target.value
                    })}
                  >
                    <option value="car">Car</option>
                    <option value="two_wheeler">Two-wheeler</option>
                  </select>
                </label>

                <label>
                  Number of slots
                  <input
                    type="number"
                    min="1"
                    max="500"
                    value={slotForm.count}
                    onChange={e => setSlotForm({
                      ...slotForm,
                      count: Number(e.target.value)
                    })}
                  />
                </label>

                <button className="primary">Create slots</button>
              </form>
            </section>

            <section className="panel">
              <h2>Parking entry QR scanner</h2>
              <p>Refresh bookings before scanning. Only confirmed bookings for your facilities can be checked in.</p>
              <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap', marginBottom: 14 }}>
                <button className="primary" onClick={loadBookings}>Refresh owner bookings</button>
                {!scannerActive ? (
                  <button onClick={startQrScanner}>Open camera scanner</button>
                ) : (
                  <button onClick={stopQrScanner}>Stop scanner</button>
                )}
              </div>
              {scannerActive && (
                <video ref={scannerVideoRef} muted playsInline style={{ width: 'min(100%, 440px)', display: 'block', borderRadius: 14, background: '#101820' }} />
              )}
              {scannerMessage && <div className="notice info" role="status">{scannerMessage}</div>}
              <label style={{ maxWidth: 520, marginTop: 14 }}>
                Manual QR token fallback
                <input value={manualQrToken} onChange={e => setManualQrToken(e.target.value)} placeholder="Paste scanned QR token" />
              </label>
              <button className="primary" style={{ marginTop: 10 }} disabled={scannerBusy || !manualQrToken.trim()} onClick={() => verifyScannedToken(manualQrToken)}>
                {scannerBusy ? 'Verifying...' : 'Verify entry pass'}
              </button>
            </section>

            <section className="panel">
              <h2>Owner bookings</h2>
              <button onClick={loadBookings}>Refresh</button>
              {bookings.map(b => (
                <article className="item" key={b.id}>
                  <div>
                    <b>{b.parking_name || 'Parking booking'}</b>
                    <p>{b.id} · {b.status} · ₹{b.amount}</p>
                    <small>{b.start_at ? new Date(b.start_at).toLocaleString() : ''}</small>
                  </div>
                </article>
              ))}
            </section>
          </>
        )}

        {/* ADMIN DASHBOARD */}
        {user.role === 'admin' && (
          <>
            <section className="panel">
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 12, flexWrap: 'wrap' }}>
                <div>
                  <h2 style={{ marginBottom: 6 }}>Admin overview</h2>
                  <p style={{ margin: 0, color: '#718078' }}>Monitor users, parking facilities and reservations.</p>
                </div>
                <button onClick={() => { loadAdminSummary(); loadAllFacilities(); loadPending(); loadPendingPayments() }}>Refresh dashboard</button>
              </div>
              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(140px, 1fr))', gap: 12, marginTop: 18 }}>
                {[
                  ['Users', adminSummary?.users ?? '—'],
                  ['All facilities', adminSummary?.parking_total ?? allFacilities.length],
                  ['Pending facilities', adminSummary?.parking_pending ?? pending.length],
                  ['Bookings', adminSummary?.bookings ?? '—']
                ].map(([label, value]) => (
                  <div key={label} style={{ padding: 16, borderRadius: 12, background: '#f2f7f3', border: '1px solid #e0eae2' }}>
                    <div style={{ fontSize: 13, color: '#718078' }}>{label}</div>
                    <strong style={{ display: 'block', fontSize: 25, marginTop: 5 }}>{value}</strong>
                  </div>
                ))}
              </div>
            </section>

            <section className="panel">
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 12, flexWrap: 'wrap' }}>
                <div>
                  <h2 style={{ marginBottom: 5 }}>Manage all parking facilities</h2>
                  <p style={{ margin: 0, color: '#718078' }}>View approved, pending and rejected facilities. Admin can permanently remove a facility.</p>
                </div>
                <button onClick={loadAllFacilities} disabled={facilitiesLoading}>
                  {facilitiesLoading ? 'Loading...' : 'Refresh facilities'}
                </button>
              </div>

              {facilitiesLoading && <p>Loading parking facilities...</p>}
              {!facilitiesLoading && allFacilities.length === 0 && (
                <p style={{ color: '#718078', marginTop: 18 }}>No parking facilities found.</p>
              )}

              {allFacilities.map(p => {
                const status = String(p.status || p.approval_status || 'unknown').toLowerCase()
                const statusColor = status === 'approved' ? '#16794b' : status === 'pending' ? '#9a6700' : status === 'rejected' ? '#b42318' : '#52616b'
                return (
                  <article className="item" key={p.id}>
                    <div style={{ minWidth: 0, flex: 1 }}>
                      <div style={{ display: 'flex', alignItems: 'center', gap: 9, flexWrap: 'wrap' }}>
                        <b>{p.name || 'Unnamed facility'}</b>
                        <span style={{ fontSize: 12, fontWeight: 700, textTransform: 'capitalize', color: statusColor, background: `${statusColor}14`, padding: '4px 9px', borderRadius: 20 }}>{status}</span>
                      </div>
                      <p>{p.address || 'Address not provided'}</p>
                      <small>Facility ID: {p.id}</small>
                      <div style={{ display: 'flex', gap: 12, flexWrap: 'wrap', marginTop: 7, color: '#718078', fontSize: 13 }}>
                        <span>{p.supports_car ? 'Cars' : ''}{p.supports_car && p.supports_bike ? ' · ' : ''}{p.supports_bike ? 'Two-wheelers' : ''}</span>
                        <span>{p.free_parking ? 'Free parking' : `₹${Number(p.price_per_hour || 0).toFixed(2)} / hour`}</span>
                        {p.created_at && <span>Added: {new Date(p.created_at).toLocaleDateString()}</span>}
                      </div>
                    </div>
                    <div className="admin-actions" style={{ alignItems: 'center' }}>
                      <button
                        className="danger"
                        onClick={() => deleteFacility(p)}
                        disabled={deletingFacilityId === p.id}
                        title="Permanently delete this parking facility"
                      >
                        {deletingFacilityId === p.id ? 'Deleting...' : 'Delete facility'}
                      </button>
                    </div>
                  </article>
                )
              })}
              <p style={{ color: '#718078', fontSize: 13, marginTop: 12 }}>Note: A facility with pending payment, confirmed, or checked-in bookings cannot be deleted. Resolve those bookings first.</p>
            </section>

            <section className="panel">
              <h2>Pending facilities</h2>
              <button onClick={loadPending}>Load pending facilities</button>

              {pending.map(p => (
                <article className="item" key={p.id}>
                  <div>
                    <b>{p.name}</b>
                    <p>{p.address}</p>
                  </div>

                  <div className="admin-actions">
                    <button onClick={() => decide(p.id, 'approved')}>Approve</button>
                    <button onClick={() => decide(p.id, 'rejected')}>Reject</button>
                  </div>
                </article>
              ))}
            </section>

            <section className="panel">
              <h2>UPI Payment Verification</h2>
              <button onClick={loadPendingPayments}>Load pending payments</button>

              {pendingPayments.map(p => (
                <article className="item" key={p.id}>
                  <div>
                    <b>{p.parking_name}</b>
                    <p>Customer: {p.customer_name}</p>
                    <p>Email: {p.customer_email}</p>
                    <p>Amount: ₹{Number(p.amount).toFixed(2)}</p>
                    <p>Transaction ID: {p.utr}</p>
                  </div>

                  <div className="admin-actions">
                    <button onClick={() => decidePayment(p.id, 'approved')}>
                      Verify & Confirm
                    </button>
                    <button onClick={() => decidePayment(p.id, 'rejected')}>
                      Reject
                    </button>
                  </div>
                </article>
              ))}
            </section>
          </>
        )}
      </>
    )}

    <footer
      style={{
        borderTop: '1px solid rgba(255,255,255,.1)',
        padding: '25px clamp(20px, 6vw, 88px)',
        color: '#8292a5',
        display: 'flex',
        justifyContent: 'space-between',
        flexWrap: 'wrap',
        gap: 12
      }}
    >
      <span>
        Easy<span style={styles.green}>Park</span> · Smart Parking, Simplified
      </span>

      <span>OpenStreetMap · MongoDB</span>

      <a
        href="https://github.com/KGSLikith/Easypark"
        target="_blank"
        rel="noreferrer"
        style={{ color: '#4ade80' }}
      >
        GitHub
      </a>
    </footer>
  </main>
}
