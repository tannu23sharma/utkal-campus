import api from '../api/axios';

const store = (data) => {
    localStorage.setItem('userPrivacy', JSON.stringify(data));
    localStorage.setItem('userPrefs', JSON.stringify(data));
};

export const syncSettings = () => api.get('/settings').then(({ data }) => store(data)).catch(() => {});
export const saveSettings = (next) => api.patch('/settings', next).then(({ data }) => store(data));