import { API_ENDPOINTS } from '../config/networkConfig.js';
import { getLanguageForFile } from '../config/editorConfig.js';

/**
 * Normalize a project entry returned from `/api/projects` (string or `{ name }`).
 */
export const extractProjectName = (project) => {
  if (!project) return '';
  if (typeof project === 'string') return project;
  return project.name || project.id || '';
};

/**
 * Normalize slash separators and strip leading slashes from relative file paths.
 */
export const normalizeFilePath = (filePath = '') => {
  return String(filePath).replace(/\\/g, '/').replace(/^\/+/, '').replace(/\/+/g, '/');
};

/**
 * Return parent directory path (empty string for root-level files).
 */
export const getParentDirectory = (filePath = '') => {
  const normalized = normalizeFilePath(filePath);
  const idx = normalized.lastIndexOf('/');
  return idx === -1 ? '' : normalized.slice(0, idx);
};

/**
 * Flatten a hierarchical project structure tree into a linear list of file descriptors.
 */
export const flattenFileTree = (node, acc = []) => {
  if (!node) return acc;
  if (Array.isArray(node)) {
    node.forEach((child) => flattenFileTree(child, acc));
    return acc;
  }
  if (node.type === 'file') {
    acc.push({
      name: node.name,
      path: normalizeFilePath(node.path || node.name),
      language: getLanguageForFile(node.path || node.name),
    });
  }
  if (Array.isArray(node.children)) {
    node.children.forEach((child) => flattenFileTree(child, acc));
  }
  return acc;
};

/**
 * Filter a flattened file list or in-memory file map by filename or query text.
 */
export const searchFiles = (files = [], query = '') => {
  const needle = query.trim().toLowerCase();
  if (!needle) return files;
  return files.filter((item) => {
    const pathMatch = (item.path || item.name || '').toLowerCase().includes(needle);
    const contentMatch =
      typeof item.content === 'string' && item.content.toLowerCase().includes(needle);
    return pathMatch || contentMatch;
  });
};

/**
 * Search files and file contents inside a backend project workspace.
 */
export const searchProjectOnBackend = async (projectName, query) => {
  const name = extractProjectName(projectName);
  if (!name || !query.trim()) return [];

  const response = await fetch(
    `${API_ENDPOINTS.backendBaseUrl}/projects/${encodeURIComponent(name)}/search?q=${encodeURIComponent(query)}`
  );
  if (!response.ok) {
    throw new Error(`Search failed (${response.status})`);
  }
  const data = await response.json();
  return data.results || [];
};

export default {
  extractProjectName,
  normalizeFilePath,
  getParentDirectory,
  flattenFileTree,
  searchFiles,
  searchProjectOnBackend,
};
