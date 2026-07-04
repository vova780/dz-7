const AdminApi = {
  async listUsers() {
    return request('/admin/users', { method: 'GET' });
  },

  async updateUser(userId, patch) {
    return request(`/admin/users/${userId}`, { method: 'PATCH', body: patch });
  },

  async resetPassword(userId, new_password) {
    return request(`/admin/users/${userId}/password`, { method: 'PUT', body: { new_password } });
  },

  async deleteUser(userId) {
    return request(`/admin/users/${userId}`, { method: 'DELETE' });
  },
};
