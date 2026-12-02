import axios from 'axios';

// All requests go through the Vite dev proxy (/api -> http://localhost:5000).
const api = axios.create({ baseURL: '/api' });

export default api;
