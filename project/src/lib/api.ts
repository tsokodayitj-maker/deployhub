const API_URL = import.meta.env.VITE_API_URL || 'http://localhost:3001';
const API_KEY = import.meta.env.VITE_API_KEY || '';

interface User {
  id: string;
  email: string;
  full_name: string;
}

interface Project {
  id: string;
  user_id: string;
  name: string;
  github_repo_url: string;
  github_repo_name: string;
  branch: string;
  build_command: string;
  output_directory: string;
  install_command: string;
  framework: string;
  status: string;
  subdomain: string;
  created_at: string;
  updated_at: string;
}

interface Deployment {
  id: string;
  project_id: string;
  status: string;
  commit_sha: string;
  commit_message: string;
  branch: string;
  build_logs?: string;
  deploy_url?: string;
  build_time?: number;
  started_at: string;
  completed_at?: string;
  created_at: string;
}

class ApiClient {
  private token: string | null = null;

  constructor() {
    this.token = localStorage.getItem('auth_token');
  }

  private async request<T>(endpoint: string, options: RequestInit = {}): Promise<T> {
    const headers: HeadersInit = {
      'Content-Type': 'application/json',
      ...options.headers,
    };

    if (this.token) {
      headers['Authorization'] = `Bearer ${this.token}`;
    }

    if (API_KEY) {
      headers['X-API-Key'] = API_KEY;
    }

    const response = await fetch(`${API_URL}${endpoint}`, {
      ...options,
      headers,
    });

    if (!response.ok) {
      const error = await response.json().catch(() => ({ error: 'Request failed' }));
      throw new Error(error.error || error.message || 'Request failed');
    }

    return response.json();
  }

  async signUp(email: string, password: string, fullName: string): Promise<{ user: User; token: string }> {
    const result = await this.request<{ user: User; token: string }>('/api/auth/signup', {
      method: 'POST',
      body: JSON.stringify({ email, password, full_name: fullName }),
    });

    this.token = result.token;
    localStorage.setItem('auth_token', result.token);
    return result;
  }

  async signIn(email: string, password: string): Promise<{ user: User; token: string }> {
    const result = await this.request<{ user: User; token: string }>('/api/auth/login', {
      method: 'POST',
      body: JSON.stringify({ email, password }),
    });

    this.token = result.token;
    localStorage.setItem('auth_token', result.token);
    return result;
  }

  async signOut(): Promise<void> {
    this.token = null;
    localStorage.removeItem('auth_token');
  }

  async getCurrentUser(): Promise<User | null> {
    if (!this.token) return null;

    try {
      return await this.request<User>('/api/auth/me');
    } catch {
      this.token = null;
      localStorage.removeItem('auth_token');
      return null;
    }
  }

  async getProjects(): Promise<Project[]> {
    return this.request<Project[]>('/api/projects');
  }

  async getProject(id: string): Promise<Project> {
    return this.request<Project>(`/api/projects/${id}`);
  }

  async createProject(data: {
    name: string;
    github_repo_url: string;
    github_repo_name: string;
    branch: string;
    build_command: string;
    output_directory: string;
    install_command: string;
    framework: string;
  }): Promise<Project> {
    return this.request<Project>('/api/projects', {
      method: 'POST',
      body: JSON.stringify(data),
    });
  }

  async updateProject(id: string, data: Partial<Project>): Promise<Project> {
    return this.request<Project>(`/api/projects/${id}`, {
      method: 'PUT',
      body: JSON.stringify(data),
    });
  }

  async deleteProject(id: string): Promise<void> {
    await this.request(`/api/projects/${id}`, {
      method: 'DELETE',
    });
  }

  async getDeployments(projectId: string): Promise<Deployment[]> {
    return this.request<Deployment[]>(`/api/projects/${projectId}/deployments`);
  }

  async triggerDeployment(projectId: string): Promise<Deployment> {
    return this.request<Deployment>(`/api/projects/${projectId}/deploy`, {
      method: 'POST',
    });
  }

  async getEnvironmentVariables(projectId: string): Promise<Array<{ id: string; key: string; value: string }>> {
    return this.request(`/api/projects/${projectId}/env`);
  }

  async setEnvironmentVariable(projectId: string, key: string, value: string): Promise<void> {
    await this.request(`/api/projects/${projectId}/env`, {
      method: 'POST',
      body: JSON.stringify({ key, value }),
    });
  }

  async deleteEnvironmentVariable(projectId: string, id: string): Promise<void> {
    await this.request(`/api/projects/${projectId}/env/${id}`, {
      method: 'DELETE',
    });
  }

  async getDomains(projectId: string): Promise<Array<{
    id: string;
    domain: string;
    is_verified: boolean;
    ssl_status: string;
    verification_token: string;
  }>> {
    return this.request(`/api/projects/${projectId}/domains`);
  }

  async addDomain(projectId: string, domain: string): Promise<any> {
    return this.request(`/api/projects/${projectId}/domains`, {
      method: 'POST',
      body: JSON.stringify({ domain }),
    });
  }

  async verifyDomain(domainId: string): Promise<{ verified: boolean }> {
    return this.request(`/api/domains/${domainId}/verify`, {
      method: 'POST',
    });
  }

  async deleteDomain(domainId: string): Promise<void> {
    await this.request(`/api/domains/${domainId}`, {
      method: 'DELETE',
    });
  }
}

export const api = new ApiClient();
export type { User, Project, Deployment };
