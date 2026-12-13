import api, { responseData } from './api.js'

export const getConversations = () => api.get('/chat').then(responseData)
export const startConversation = (payload) => api.post('/chat/mulai', payload).then(responseData)
export const getConversation = (id) => api.get(`/chat/${id}`).then(responseData)
export const sendMessage = (id, isi) => api.post(`/chat/${id}/pesan`, { isi }).then(responseData)
