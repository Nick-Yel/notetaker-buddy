import axios from 'axios'

const api = axios.create({
  baseURL: '/api',
  timeout: 60000,
  headers: { 'Content-Type': 'application/json' }
})

// Attach JWT from localStorage on every request
api.interceptors.request.use(
  (config) => {
    const token = localStorage.getItem('token')
    if (token) config.headers.Authorization = `Bearer ${token}`
    if (import.meta.env.DEV) console.log(`[API] ${config.method?.toUpperCase()} ${config.url}`)
    return config
  },
  (error) => Promise.reject(error)
)

// On 401 clear token and redirect to /login
api.interceptors.response.use(
  (response) => response,
  (error) => {
    if (error.response?.status === 401) {
      localStorage.removeItem('token')
      window.location.href = '/login'
    }
    const message = error.response?.data?.error || error.response?.data?.message || error.message
    const enhancedError = new Error(message)
    enhancedError.status = error.response?.status
    enhancedError.data = error.response?.data
    return Promise.reject(enhancedError)
  }
)

// Diary API
export const diaryApi = {
  list: () => api.get('/diary'),
  getByDate: (date) => api.get(`/diary/${date}`),
  save: (data) => api.post('/diary', data),
  update: (id, data) => api.put(`/diary/${id}`, data),
  delete: (id) => api.delete(`/diary/${id}`)
}

// Audio API
export const audioApi = {
  upload: (formData) => api.post('/audio/upload', formData, { headers: { 'Content-Type': 'multipart/form-data' } }),
  transcribe: (data) => api.post('/audio/transcribe', data),
  delete: (id) => api.delete(`/audio/${id}`)
}

// AI API
export const aiApi = {
  summarize: (data) => api.post('/ai/summarize', data),
  chat: (data) => api.post('/ai/chat', data),
  status: () => api.get('/ai/status')
}

// Calendar API
export const calendarApi = {
  status: () => api.get('/calendar/status'),
  getAuthUrl: () => api.get('/calendar/auth-url'),
  getEvents: (days = 7) => api.get(`/calendar/events?days=${days}`),
  createEvent: (data) => api.post('/calendar/create-event', data),
  disconnect: () => api.delete('/calendar/disconnect')
}

export default api
