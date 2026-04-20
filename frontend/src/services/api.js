import axios from 'axios';

const API_BASE = 'http://localhost:8000/api';

const apiClient = axios.create({
  baseURL: API_BASE,
  timeout: 10000,
  headers: {
    'Content-Type': 'application/json',
  },
});

// Детальное логирование запросов
apiClient.interceptors.request.use(
  config => {
    console.log('🚀 Making request:', {
      method: config.method?.toUpperCase(),
      url: config.url,
      data: config.data,
      headers: config.headers,
    });
    return config;
  },
  error => {
    console.error('❌ Request error:', error);
    return Promise.reject(error);
  }
);

// Детальное логирование ответов
apiClient.interceptors.response.use(
  response => {
    console.log('✅ Response received:', {
      status: response.status,
      data: response.data,
      headers: response.headers,
    });
    return response;
  },
  error => {
    console.error('❌ Response error:', {
      message: error.message,
      response: error.response?.data,
      status: error.response?.status,
      headers: error.response?.headers,
    });
    return Promise.reject(error);
  }
);

export const systemAPI = {
  // Systems
  getSystems: () => apiClient.get('/systems/'),
  getSystem: id => apiClient.get(`/systems/${id}/`),
  createSystem: data => apiClient.post('/systems/', data),
  updateSystem: (id, data) => apiClient.put(`/systems/${id}/`, data),
  deleteSystem: id => apiClient.delete(`/systems/${id}/`),

  // Методы для загрузки всех данных - ИСПРАВЛЕНО!
  getAllGoals: (params = {}) => apiClient.get('/goals/', { params }),
  getAllNeeds: (params = {}) => apiClient.get('/needs/', { params }),
  getAllConnections: (params = {}) => apiClient.get('/connections/', { params }),

  // Connections
  getConnections: () => apiClient.get('/connections/'),
  getSystemConnections: systemId => apiClient.get(`/systems/${systemId}/connections/`),
  createConnection: data => apiClient.post('/connections/', data),
  updateConnection: (id, data) => apiClient.put(`/connections/${id}/`, data),
  deleteConnection: id => apiClient.delete(`/connections/${id}/`),

  // Goals
  getGoals: () => apiClient.get('/goals/'),
  getSystemGoals: async systemId => {
    try {
      return await apiClient.get(`/systems/${systemId}/goals/`);
    } catch (error) {
      console.warn('⚠️ System goals endpoint failed, falling back to filtering');

      const response = await apiClient.get('/goals/');
      const allGoals = response.data.results || response.data || [];

      // Фильтруем по полю system (а не target_system)
      const systemGoals = allGoals.filter(goal => {
        const systemIdValue = typeof goal.system === 'object' ? goal.system.id : goal.system;
        return systemIdValue === systemId;
      });

      return {
        data: systemGoals,
        status: 200,
        statusText: 'OK',
        headers: response.headers,
        config: response.config,
      };
    }
  },
  createGoal: data => {
    console.log('📤 Creating goal with data:', data);
    return apiClient.post('/goals/', data);
  },
  
  moveSystem: (systemId, newParentId) => {
    return apiClient.patch(`/systems/${systemId}/`, {
      parent: newParentId || null,
    });
  },

  updateGoal: (id, data) => apiClient.put(`/goals/${id}/`, data),
  deleteGoal: id => apiClient.delete(`/goals/${id}/`),

  // Needs
  getNeeds: () => apiClient.get('/needs/'),
  getSystemNeeds: async systemId => {
    try {
      return await apiClient.get(`/systems/${systemId}/needs/`);
    } catch (error) {
      console.warn('⚠️ System needs endpoint failed, falling back to filtering');

      const response = await apiClient.get('/needs/');
      const allNeeds = response.data.results || response.data || [];

      // Фильтруем по полю system (а не required_system)
      const systemNeeds = allNeeds.filter(need => {
        const systemIdValue = typeof need.system === 'object' ? need.system.id : need.system;
        return systemIdValue === systemId;
      });

      return {
        data: systemNeeds,
        status: 200,
        statusText: 'OK',
        headers: response.headers,
        config: response.config,
      };
    }
  },

  createNeed: data => {
    console.log('📤 Creating need with data:', data);
    return apiClient.post('/needs/', data);
  },
  updateNeed: (id, data) => apiClient.put(`/needs/${id}/`, data),
  deleteNeed: id => apiClient.delete(`/needs/${id}/`),
};

// Вспомогательная функция для извлечения данных из ответа
export const extractData = response => {
  const data = response.data;

  if (Array.isArray(data)) {
    return data;
  }

  if (data && data.results) {
    return data.results;
  }

  if (data && data.data) {
    return data.data;
  }

  return data;
};

// Вспомогательные функции для создания данных
export const createSystemData = (name, description, parentId = null) => ({
  name,
  description,
  parent: parentId,
  properties: {},
});

export const createConnectionData = (sourceId, targetId, transferId, properties = {}) => ({
  source: sourceId,
  target: targetId,
  transfer: transferId,
  properties,
});

export const createGoalData = (systemId, targetSystemId, description, metrics = {}) => ({
  system: systemId,
  target_system: targetSystemId,
  description,
  metrics,
});

export const createNeedData = (systemId, requiredSystemId, description, metrics = {}) => ({
  system: systemId,
  required_system: requiredSystemId,
  description,
  metrics,
});