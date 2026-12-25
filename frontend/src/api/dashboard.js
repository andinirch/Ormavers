import api, { responseData } from './api.js'

export const getDashboard = () => api.get('/dashboard').then(responseData)
