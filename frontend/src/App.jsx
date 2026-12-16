import React, { useEffect, useState } from 'react'
import { MapContainer, TileLayer, Marker, Popup } from 'react-leaflet'
import L from 'leaflet'
import api from './api'

delete L.Icon.Default.prototype._getIconUrl
L.Icon.Default.mergeOptions({
  iconRetinaUrl: 'https://cdnjs.cloudflare.com/ajax/libs/leaflet/1.9.4/images/marker-icon-2x.png',
  iconUrl: 'https://cdnjs.cloudflare.com/ajax/libs/leaflet/1.9.4/images/marker-icon.png',
  shadowUrl: 'https://cdnjs.cloudflare.com/ajax/libs/leaflet/1.9.4/images/marker-shadow.png'
})

const apiError = e => {
  const d = e.response?.data?.detail
  if (Array.isArray(d)) return d.map(x => x.msg).join(' ')
  if (typeof d === 'string') return d
  return e.response ? 'Request failed. Please try again.' : 'Cannot connect to backend.'
}
const localDate = d => new Date(d.getTime() - d.getTimezoneOffset() * 60000).toISOString().slice(0, 16)

export default function App() {
  const [user, setUser] = useState(null)
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [name, setName] = useState('')
  const [role, setRole] = useState('user')
  const [register, setRegister] = useState(false)
  const [message, setMessage] = useState('')
  const [kind, setKind] = useState('info')
  const [busy, setBusy] = useState(false)

  const [lat, setLat] = useState('17.385')
  const [lng, setLng] = useState('78.4867')
  const [vehicle, setVehicle] = useState('car')
  const [places, setPlaces] = useState([])
  const [bookings, setBookings] = useState([])
  const [pending, setPending] = useState([])
  const [locating, setLocating] = useState(false)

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
    name: '', address: '', latitude: 17.385, longitude: 78.4867,
    description: '', supports_car: true, supports_bike: true,
    free_parking: false, price_per_hour: 30, currency: 'INR'
  })
  const [slotForm, setSlotForm] = useState({ vehicle_type: 'car', count: 10, label_prefix: 'Slot' })

  const notify = (text, type = 'info') => { setMessage(text); setKind(type) }

  useEffect(() => {
    if (!localStorage.getItem('easypark_token')) return
    api.get('/auth/me').then(r => setUser(r.data)).catch(() => {
      localStorage.removeItem('easypark_token')
      setUser(null)
    })
  }, [])

  const auth = async e => {
    e.preventDefault()
    if (busy) return
    if (register && name.trim().length < 2) return notify('Name must contain at least 2 characters.', 'error')
    if (password.length < 8 || password.length > 72) return notify('Password must be 8 to 72 characters.', 'error')
    setBusy(true)
    try {
      const r = register
        ? await api.post('/auth/register', { name: name.trim(), email: email.trim(), password, role })
        : await api.post('/auth/login', { email: email.trim(), password })
      localStorage.setItem('easypark_token', r.data.access_token)
      setUser(r.data.user)
      setPassword('')
      notify(register ? 'Registration successful.' : 'Login successful.', 'success')
    } catch (e) { notify(apiError(e), 'error') }
    finally { setBusy(false) }
  }

  const logout = () => {
    localStorage.removeItem('easypark_token')
    setUser(null)
    setPlaces([])
    setBookings([])
    setChosen(null)
    setPaymentBooking(null)
    notify('Logged out successfully.', 'success')
  }

  const locate = () => {
    if (!navigator.geolocation) return notify('Geolocation is not supported by this browser.', 'error')
    setLocating(true)
    navigator.geolocation.getCurrentPosition(p => {
      setLat(String(p.coords.latitude))
      setLng(String(p.coords.longitude))
      setLocating(false)
      notify('Current location detected.', 'success')
    }, e => {
      setLocating(false)
      notify(e.code === 1 ? 'Location permission denied. Allow location in browser settings.' : 'Could not detect location. Try again.', 'error')
    }, { enableHighAccuracy: true, timeout: 15000, maximumAge: 0 })
  }

  const searchParking = async () => {
    if (!Number.isFinite(Number(lat)) || !Number.isFinite(Number(lng))) return notify('Enter valid coordinates.', 'error')
    setBusy(true)
    try {
      const r = await api.get('/parking/nearby', { params: { lat: Number(lat), lng: Number(lng), radius_km: 15, vehicle_type: vehicle } })
      setPlaces(r.data)
      notify(`${r.data.length} approved facilities found.`, 'success')
    } catch (e) { notify(apiError(e), 'error') }
    finally { setBusy(false) }
  }

  const loadBookings = async () => {
    try {
      const r = await api.get(user?.role === 'owner' ? '/owner/bookings' : '/bookings/mine')
      setBookings(r.data)
      notify('Bookings refreshed.', 'success')
    } catch (e) { notify(apiError(e), 'error') }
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
    if (!p || !start || !end) return notify('Select arrival and departure times.', 'error')
    const s = new Date(start), e = new Date(end)
    if (Number.isNaN(s.getTime()) || Number.isNaN(e.getTime()) || e <= s) return notify('Departure must be after arrival.', 'error')
    if (s <= new Date()) return notify('Arrival must be in the future.', 'error')
    setChecking(true)
    setSlots([])
    setSlotId('')
    try {
      const r = await api.get(`/parking/${p.id}/slots/availability`, {
        params: { vehicle_type: vehicle, start_at: s.toISOString(), end_at: e.toISOString() }
      })
      setSlots(r.data)
      const count = r.data.filter(x => x.available).length
      notify(count ? `${count} slots available. Select one.` : 'No slots available for this period.', count ? 'success' : 'error')
    } catch (e) { notify(apiError(e), 'error') }
    finally { setChecking(false) }
  }

  const confirmBooking = async () => {
    if (!chosen || !slotId) return notify('Select an available slot.', 'error')
    const s = new Date(startAt), e = new Date(endAt)
    if (s <= new Date() || e <= s) return notify('Select a valid future parking period.', 'error')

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
      await api.post(`/bookings/${paymentBooking.id}/payment`, { utr: utr.trim() })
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
    } catch (e) { notify(apiError(e), 'error') }
  }

  const decidePayment = async (id, decision) => {
    try {
      await api.post(`/admin/payments/${id}/decision`, { decision })
      notify(decision === 'approved' ? 'Payment verified. Booking confirmed.' : 'Payment rejected.', 'success')
      await loadPendingPayments()
    } catch (e) { notify(apiError(e), 'error') }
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
    } catch (e) { notify(apiError(e), 'error') }
  }

  const addSlots = async e => {
    e.preventDefault()
    try {
      const r = await api.get('/parking/mine')
      if (!r.data.length) return notify('Register a facility first.', 'error')
      await api.post(`/parking/${r.data[0].id}/slots`, slotForm)
      notify('Parking slots created.', 'success')
    } catch (e) { notify(apiError(e), 'error') }
  }

  const loadPending = async () => {
    try {
      const r = await api.get('/admin/parking/pending')
      setPending(r.data)
    } catch (e) { notify(apiError(e), 'error') }
  }

  const decide = async (id, decision) => {
    try {
      await api.post(`/admin/parking/${id}/decision`, { decision, note: '' })
      notify(`Facility ${decision}.`, 'success')
      await loadPending()
    } catch (e) { notify(apiError(e), 'error') }
  }

  return <main>
    <header>
      <div>
        <div className="brand">EasyPark</div>
        <small>Find it. Book it. Park easy.</small>
      </div>
      {user && <div className="session">{user.name} · {user.role}<button onClick={logout}>Logout</button></div>}
    </header>

    {message && <div className={`notice ${kind}`} role="alert">{message}</div>}

    {!user ? <section className="panel auth">
      <h1>{register ? 'Create account' : 'Welcome back'}</h1>
      <form onSubmit={auth}>
        {register && <>
          <label>Name<input value={name} onChange={e => setName(e.target.value)} minLength="2" required /></label>
          <label>Account type<select value={role} onChange={e => setRole(e.target.value)}>
            <option value="user">Driver</option>
            <option value="owner">Parking owner</option>
          </select></label>
        </>}
        <label>Email<input type="email" value={email} onChange={e => setEmail(e.target.value)} required /></label>
        <label>Password<input type="password" value={password} onChange={e => setPassword(e.target.value)} minLength="8" maxLength="72" required /></label>
        <button className="primary" disabled={busy}>{busy ? 'Please wait...' : register ? 'Register' : 'Login'}</button>
      </form>
      <p className="link" onClick={() => { setRegister(!register); setPassword(''); notify('') }}>
        {register ? 'Already registered? Login' : 'New here? Create an account'}
      </p>
      <small>Admin credentials are configured in backend/.env.</small>
    </section> : <>
      {user.role === 'user' && <>
        <section className="panel">
          <h2>Find parking near a location</h2>
          <div className="grid">
            <label>Latitude<input type="number" step="any" value={lat} onChange={e => setLat(e.target.value)} /></label>
            <label>Longitude<input type="number" step="any" value={lng} onChange={e => setLng(e.target.value)} /></label>
            <label>Vehicle<select value={vehicle} onChange={e => { setVehicle(e.target.value); setChosen(null) }}>
              <option value="car">Car</option>
              <option value="two_wheeler">Two-wheeler</option>
            </select></label>
          </div>
          <button className="location-button" onClick={locate} disabled={locating}>{locating ? 'Detecting...' : '📍 Use my current location'}</button>
          <button className="primary" onClick={searchParking} disabled={busy}>{busy ? 'Searching...' : 'Search nearby'}</button>
        </section>

        <section className="panel">
          <h2>Approved parking facilities</h2>
          <div className="map">
            <MapContainer center={[Number(lat), Number(lng)]} zoom={13} scrollWheelZoom>
              <TileLayer attribution="&copy; OpenStreetMap contributors" url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png" />
              <Marker position={[Number(lat), Number(lng)]}><Popup>Search location</Popup></Marker>
              {places.filter(p => p.coordinates?.length === 2).map(p =>
                <Marker key={p.id} position={[p.coordinates[1], p.coordinates[0]]}>
                  <Popup>
                    <b>{p.name}</b><br />{p.address}<br />Slots: {p.available_slots}<br />
                    <button onClick={() => openBooking(p)}>Reserve</button>
                  </Popup>
                </Marker>
              )}
            </MapContainer>
          </div>

          {places.map(p => <article className="item" key={p.id}>
            <div>
              <b>{p.name}</b>
              <p>{p.address}</p>
              <small>{p.distance_m} m · {p.available_slots} slots · {p.free_parking ? 'Free' : `₹${p.price_per_hour}/hour`}</small>
            </div>
            <button onClick={() => openBooking(p)}>Reserve</button>
          </article>)}

          {chosen && <div className="booking-panel">
            <h2>Reserve: {chosen.name}</h2>
            <div className="grid">
              <label>Arrival date and time<input type="datetime-local" value={startAt} onChange={e => setStartAt(e.target.value)} /></label>
              <label>Departure date and time<input type="datetime-local" value={endAt} min={startAt} onChange={e => setEndAt(e.target.value)} /></label>
            </div>
            <button className="primary" disabled={checking} onClick={() => checkAvailability()}>
              {checking ? 'Checking...' : 'Check available slots'}
            </button>
            <h3>Choose a slot</h3>
            <div className="slot-grid">
              {slots.map(s => <button key={s.id} disabled={!s.available}
                className={`slot ${!s.available ? 'booked' : slotId === s.id ? 'selected' : 'available'}`}
                onClick={() => setSlotId(s.id)}>
                {s.label}<small>{s.available ? 'Available' : 'Booked'}</small>
              </button>)}
            </div>
            <p>{slots.filter(s => s.available).length} of {slots.length} available</p>
            <div className="booking-actions">
              <button className="primary" disabled={!slotId || confirming} onClick={confirmBooking}>
                {confirming ? 'Creating booking...' : 'Continue to payment'}
              </button>
              <button onClick={() => { setChosen(null); setSlots([]); setSlotId('') }}>Cancel</button>
            </div>
            {!chosen.free_parking && <small>After booking, scan the static UPI QR and submit your transaction ID for admin verification.</small>}
          </div>}
        </section>

        {paymentBooking && <section className="panel payment-panel">
          <h2>Complete UPI Payment</h2>
          <h3>Amount to pay: ₹{Number(paymentBooking.amount).toFixed(2)}</h3>
          <p>Scan this PhonePe QR code using PhonePe or another UPI app.</p>
          <img
            src="/upi-qr.jpeg"
            alt="PhonePe UPI QR code"
            style={{
              width: '260px',
              maxWidth: '100%',
              display: 'block',
              margin: '20px auto',
              borderRadius: '10px'
            }}
          />
          <label>UPI Transaction ID / UTR
            <input
              value={utr}
              onChange={e => setUtr(e.target.value)}
              placeholder="Enter the UPI transaction ID"
              maxLength="30"
            />
          </label>
          <button className="primary" onClick={submitUPIPayment} disabled={submittingPayment || !utr.trim()}>
            {submittingPayment ? 'Submitting...' : 'Submit payment details'}
          </button>
          <small>Keep your UPI receipt. Your booking is not confirmed until an administrator verifies the payment.</small>
        </section>}

        <section className="panel">
          <h2>My reservations</h2>
          <button onClick={loadBookings}>Refresh bookings</button>
          {bookings.map(b => <article className="item" key={b.id}>
            <div>
              {b.parking_name || b.id}
              <p>{b.status} · ₹{b.amount} · Payment: {b.payment_status || 'unknown'}</p>
              {b.utr && <small>UTR: {b.utr}</small>}
            </div>
          </article>)}
        </section>
      </>}

      {user.role === 'owner' && <>
        <section className="panel">
          <h2>Register parking facility</h2>
          <form className="grid" onSubmit={submitFacility}>
            {['name', 'address', 'latitude', 'longitude', 'description', 'price_per_hour'].map(k =>
              <label key={k}>{k.replaceAll('_', ' ')}
                <input value={facility[k]} required={['name', 'address', 'latitude', 'longitude'].includes(k)}
                  onChange={e => setFacility({ ...facility, [k]: e.target.value })} />
              </label>
            )}
            <label className="check-label">
              <input type="checkbox" checked={facility.free_parking}
                onChange={e => setFacility({ ...facility, free_parking: e.target.checked })} />
              Free parking
            </label>
            <button className="primary">Submit for approval</button>
          </form>
        </section>

        <section className="panel">
          <h2>Add slots to latest facility</h2>
          <form className="grid" onSubmit={addSlots}>
            <label>Vehicle<select value={slotForm.vehicle_type} onChange={e => setSlotForm({ ...slotForm, vehicle_type: e.target.value })}>
              <option value="car">Car</option>
              <option value="two_wheeler">Two-wheeler</option>
            </select></label>
            <label>Number of slots<input type="number" min="1" max="500" value={slotForm.count}
              onChange={e => setSlotForm({ ...slotForm, count: Number(e.target.value) })} /></label>
            <button className="primary">Create slots</button>
          </form>
        </section>

        <section className="panel">
          <h2>Owner bookings</h2>
          <button onClick={loadBookings}>Refresh</button>
          {bookings.map(b => <article className="item" key={b.id}>{b.id} · {b.status} · ₹{b.amount}</article>)}
        </section>
      </>}

      {user.role === 'admin' && <>
        <section className="panel">
          <h2>Pending facilities</h2>
          <button onClick={loadPending}>Load pending facilities</button>
          {pending.map(p => <article className="item" key={p.id}>
            <div><b>{p.name}</b><p>{p.address}</p></div>
            <div className="admin-actions">
              <button onClick={() => decide(p.id, 'approved')}>Approve</button>
              <button onClick={() => decide(p.id, 'rejected')}>Reject</button>
            </div>
          </article>)}
        </section>

        <section className="panel">
          <h2>UPI Payment Verification</h2>
          <button onClick={loadPendingPayments}>Load pending payments</button>
          {pendingPayments.map(p => <article className="item" key={p.id}>
            <div>
              <b>{p.parking_name}</b>
              <p>Customer: {p.customer_name}</p>
              <p>Email: {p.customer_email}</p>
              <p>Amount: ₹{Number(p.amount).toFixed(2)}</p>
              <p>Transaction ID: {p.utr}</p>
            </div>
            <div className="admin-actions">
              <button onClick={() => decidePayment(p.id, 'approved')}>Verify & Confirm</button>
              <button onClick={() => decidePayment(p.id, 'rejected')}>Reject</button>
            </div>
          </article>)}
        </section>
      </>}
    </>}

    <footer>EasyPark MVP · OpenStreetMap · MongoDB</footer>
  </main>
}
