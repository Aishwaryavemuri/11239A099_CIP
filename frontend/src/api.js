const API_BASE = import.meta.env.VITE_API_BASE_URL || (import.meta.env.DEV ? '/api' : 'https://your-backend-url.railway.app/api');

const handleResponse = async (response) => {
  const contentType = response.headers.get('content-type');
  let json = {};
  
  try {
    if (contentType && contentType.includes('application/json')) {
      json = await response.json();
    } else {
      // If not JSON, it's likely an HTML error page or empty response
      const text = await response.text();
      throw new Error(`Server returned non-JSON response: ${response.status} ${response.statusText}`);
    }
  } catch (err) {
    if (err.message.includes('non-JSON')) throw err;
    throw new Error('Failed to parse server response. The server might be down or blocked.');
  }

  if (!response.ok) throw new Error(json.error || json.message || `Server error (${response.status})`);
  return json;
};

export const loginUser = (values) => {
  return fetch(`${API_BASE}/auth/login`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(values)
  }).then(handleResponse);
};

export const logoutUser = (token) => {
  return fetch(`${API_BASE}/auth/logout`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${token}`
    }
  }).then(handleResponse);
};

export const googleAuthUser = (userInfo) => {
  return fetch(`${API_BASE}/auth/google`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(userInfo),
  }).then(handleResponse);
};

export const registerUser = (values) => {
  return fetch(`${API_BASE}/auth/register`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(values)
  }).then(handleResponse);
};

export const getProfile = (token) => {
  return fetch(`${API_BASE}/auth/profile`, {
    headers: { Authorization: `Bearer ${token}` }
  }).then(handleResponse);
};

export const sendPasswordOtp = (token) => {
  return fetch(`${API_BASE}/auth/password/otp/send`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${token}`
    }
  }).then(handleResponse);
};

export const verifyPasswordOtp = (token, otp) => {
  return fetch(`${API_BASE}/auth/password/otp/verify`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${token}`
    },
    body: JSON.stringify({ otp })
  }).then(handleResponse);
};

export const changePassword = (token, values) => {
  return fetch(`${API_BASE}/auth/change-password`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${token}`
    },
    body: JSON.stringify(values)
  }).then(handleResponse);
};

export const getProducts = (token) => {
  return fetch(`${API_BASE}/products`, {
    headers: { Authorization: `Bearer ${token}` }
  }).then(handleResponse);
};

export const getPriceHistory = (token) => {
  return fetch(`${API_BASE}/products/history`, {
    headers: { Authorization: `Bearer ${token}` }
  }).then(handleResponse);
};

export const getProductById = (token, id) => {
  return fetch(`${API_BASE}/products/${id}`, {
    headers: { Authorization: `Bearer ${token}` }
  }).then(handleResponse);
};

export const addProduct = (token, values) => {
  return fetch(`${API_BASE}/products`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${token}`
    },
    body: JSON.stringify(values)
  }).then(handleResponse);
};

export const deleteProduct = (token, id) => {
  return fetch(`${API_BASE}/products/${id}`, {
    method: 'DELETE',
    headers: {
      Authorization: `Bearer ${token}`
    }
  }).then(handleResponse);
};

export const createOrder = (token, values) => {
  return fetch(`${API_BASE}/orders/create`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${token}`
    },
    body: JSON.stringify(values)
  }).then(handleResponse);
};

export const getOrders = (token) => {
  return fetch(`${API_BASE}/orders`, {
    headers: {
      Authorization: `Bearer ${token}`
    }
  }).then(handleResponse);
};
