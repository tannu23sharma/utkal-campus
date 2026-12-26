import axios from "axios";

const api = axios.create({
    baseURL: '/api',
    timeout: 15000,
});
api.interceptors.request.use((config)=>{
    const token = localStorage.getItem('token');
    if(token){
        config.headers.Authorization = `Bearer ${token}`;
    }
    return config;
});
api.interceptors.response.use(undefined, (error) => {
    if (error.response?.data?.error === 'BANNED' && window.location.pathname !== '/banned') {
        window.location.assign('/banned');
    }
    return Promise.reject(error);
});
export default api;