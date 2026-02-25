// Smart Tab Manager - Popup Script

// 全局状态
let allTabs = [];
let sessions = [];
let settings = {};
let currentView = 'domain';
let selectedTabs = new Set();

// DOM 元素
const elements = {
  activeTabs: document.getElementById('activeTabs'),
  discardedTabs: document.getElementById('discardedTabs'),
  memoryUsage: document.getElementById('memoryUsage'),
  searchInput: document.getElementById('searchInput'),
  clearSearch: document.getElementById('clearSearch'),
  tabsList: document.getElementById('tabsList'),
  sessionsList: document.getElementById('sessionsList'),
  settingsBtn: document.getElementById('settingsBtn'),
  settingsModal: document.getElementById('settingsModal'),
  closeSettings: document.getElementById('closeSettings'),
  saveSettingsBtn: document.getElementById('saveSettingsBtn'),
  saveSessionBtn: document.getElementById('saveSessionBtn'),
  saveSessionModal: document.getElementById('saveSessionModal'),
  closeSaveSession: document.getElementById('closeSaveSession'),
  confirmSaveSession: document.getElementById('confirmSaveSession'),
  sessionName: document.getElementById('sessionName'),
  exportAllBtn: document.getElementById('exportAllBtn'),
  exportModal: document.getElementById('exportModal'),
  closeExport: document.getElementById('closeExport'),
  suspendAllBtn: document.getElementById('suspendAllBtn'),
  closeDuplicatesBtn: document.getElementById('closeDuplicatesBtn'),
  autoSuspendEnabled: document.getElementById('autoSuspendEnabled'),
  suspendAfterMinutes: document.getElementById('suspendAfterMinutes'),
  excludePinned: document.getElementById('excludePinned'),
  excludeAudible: document.getElementById('excludeAudible')
};

// 初始化
document.addEventListener('DOMContentLoaded', async () => {
  await loadData();
  setupEventListeners();
  renderTabs();
  renderSessions();
});

// 加载数据
async function loadData() {
  try {
    // 获取标签页统计
    const stats = await sendMessage({ action: 'getStats' });
    updateStats(stats);

    // 获取所有标签页
    allTabs = await sendMessage({ action: 'getAllTabs' });

    // 获取会话
    sessions = await sendMessage({ action: 'getSessions' });

    // 获取设置
    settings = await sendMessage({ action: 'getSettings' });
    updateSettingsUI();
  } catch (error) {
    console.error('Load data error:', error);
    showNotification('加载数据失败', 'error');
  }
}

// 发送消息到 background
function sendMessage(request) {
  return new Promise((resolve, reject) => {
    chrome.runtime.sendMessage(request, (response) => {
      if (chrome.runtime.lastError) {
        reject(chrome.runtime.lastError);
      } else {
        resolve(response);
      }
    });
  });
}

// 更新统计信息
function updateStats(stats) {
  elements.activeTabs.textContent = stats.activeTabs || 0;
  elements.discardedTabs.textContent = stats.discardedTabs || 0;
  elements.memoryUsage.textContent = `${stats.estimatedMemoryMB || 0} MB`;
}

// 设置事件监听器
function setupEventListeners() {
  // 搜索
  elements.searchInput.addEventListener('input', debounce(handleSearch, 300));
  elements.clearSearch.addEventListener('click', clearSearch);

  // 视图切换
  document.querySelectorAll('.toggle-btn').forEach(btn => {
    btn.addEventListener('click', () => {
      document.querySelectorAll('.toggle-btn').forEach(b => b.classList.remove('active'));
      btn.classList.add('active');
      currentView = btn.dataset.view;
      renderTabs();
    });
  });

  // 设置模态框
  elements.settingsBtn.addEventListener('click', () => {
    elements.settingsModal.classList.add('active');
  });
  elements.closeSettings.addEventListener('click', () => {
    elements.settingsModal.classList.remove('active');
  });
  elements.saveSettingsBtn.addEventListener('click', saveSettings);

  // 保存会话模态框
  elements.saveSessionBtn.addEventListener('click', () => {
    elements.saveSessionModal.classList.add('active');
    elements.sessionName.value = '';
    elements.sessionName.focus();
  });
  elements.closeSaveSession.addEventListener('click', () => {
    elements.saveSessionModal.classList.remove('active');
  });
  elements.confirmSaveSession.addEventListener('click', handleSaveSession);
  elements.sessionName.addEventListener('keypress', (e) => {
    if (e.key === 'Enter') handleSaveSession();
  });

  // 导出模态框
  elements.exportAllBtn.addEventListener('click', () => {
    elements.exportModal.classList.add('active');
  });
  elements.closeExport.addEventListener('click', () => {
    elements.exportModal.classList.remove('active');
  });
  document.querySelectorAll('.export-option').forEach(btn => {
    btn.addEventListener('click', () => handleExportAll(btn.dataset.format));
  });

  // 操作按钮
  elements.suspendAllBtn.addEventListener('click', handleSuspendAll);
  elements.closeDuplicatesBtn.addEventListener('click', handleCloseDuplicates);

  // 点击模态框背景关闭
  document.querySelectorAll('.modal').forEach(modal => {
    modal.addEventListener('click', (e) => {
      if (e.target === modal) {
        modal.classList.remove('active');
      }
    });
  });

  // ESC 键关闭模态框
  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape') {
      document.querySelectorAll('.modal.active').forEach(modal => {
        modal.classList.remove('active');
      });
    }
  });
}

// 渲染标签页
function renderTabs(tabsToRender = null) {
  const tabs = tabsToRender || allTabs;
  
  if (tabs.length === 0) {
    elements.tabsList.innerHTML = `
      <div class="empty-state">
        <div class="empty-icon">📭</div>
        <p>没有找到标签页</p>
      </div>
    `;
    return;
  }

  let html = '';
  
  if (currentView === 'domain') {
    html = renderGroupedByDomain(tabs);
  } else {
    html = renderGroupedByTime(tabs);
  }
  
  elements.tabsList.innerHTML = html;
  
  // 添加分组折叠事件
  document.querySelectorAll('.group-header').forEach(header => {
    header.addEventListener('click', () => {
      const group = header.closest('.tab-group');
      const tabsContainer = group.querySelector('.group-tabs');
      const icon = header.querySelector('.collapse-icon');
      
      tabsContainer.classList.toggle('expanded');
      icon.classList.toggle('expanded');
    });
  });
  
  // 添加标签页事件
  document.querySelectorAll('.tab-item').forEach(item => {
    const tabId = parseInt(item.dataset.tabId);
    
    // 点击打开标签页
    item.addEventListener('click', (e) => {
      if (!e.target.closest('.tab-actions') && !e.target.closest('.tab-checkbox')) {
        openTab(tabId);
      }
    });
    
    // 休眠按钮
    const suspendBtn = item.querySelector('.suspend-btn');
    if (suspendBtn) {
      suspendBtn.addEventListener('click', (e) => {
        e.stopPropagation();
        handleSuspendTab(tabId);
      });
    }
    
    // 关闭按钮
    const closeBtn = item.querySelector('.close-btn');
    if (closeBtn) {
      closeBtn.addEventListener('click', (e) => {
        e.stopPropagation();
        handleCloseTab(tabId);
      });
    }
    
    // 复选框
    const checkbox = item.querySelector('.tab-checkbox');
    if (checkbox) {
      checkbox.addEventListener('change', (e) => {
        if (e.target.checked) {
          selectedTabs.add(tabId);
        } else {
          selectedTabs.delete(tabId);
        }
      });
    }
  });
  
  // 分组操作按钮
  document.querySelectorAll('.group-action-btn').forEach(btn => {
    btn.addEventListener('click', async (e) => {
      e.stopPropagation();
      const action = btn.dataset.action;
      const group = btn.closest('.tab-group');
      const tabIds = Array.from(group.querySelectorAll('.tab-item')).map(item => parseInt(item.dataset.tabId));
      
      if (action === 'close') {
        for (const tabId of tabIds) {
          await handleCloseTab(tabId);
        }
      } else if (action === 'suspend') {
        for (const tabId of tabIds) {
          await handleSuspendTab(tabId);
        }
      }
    });
  });
}

// 按域名分组渲染
function renderGroupedByDomain(tabs) {
  const groups = groupTabsByDomain(tabs);
  let html = '';
  
  // 按标签页数量排序
  const sortedGroups = Object.entries(groups).sort((a, b) => b[1].length - a[1].length);
  
  for (const [domain, domainTabs] of sortedGroups) {
    const favicon = domainTabs[0].favIconUrl || '';
    const discardedCount = domainTabs.filter(t => t.discarded).length;
    
    html += `
      <div class="tab-group">
        <div class="group-header">
          <div class="group-title">
            <span class="collapse-icon">▼</span>
            ${favicon ? `<img src="${favicon}" class="group-favicon" alt="">` : '🌐'}
            <span class="group-name">${domain}</span>
            <span class="group-count">${domainTabs.length}</span>
            ${discardedCount > 0 ? `<span class="time-label">${discardedCount} 已休眠</span>` : ''}
          </div>
          <div class="group-actions">
            <button class="group-action-btn" data-action="suspend" title="休眠全部">💤</button>
            <button class="group-action-btn" data-action="close" title="关闭全部">🗑️</button>
          </div>
        </div>
        <div class="group-tabs expanded">
          ${domainTabs.map(tab => renderTabItem(tab)).join('')}
        </div>
      </div>
    `;
  }
  
  return html;
}

// 按时间分组渲染
function renderGroupedByTime(tabs) {
  const groups = groupTabsByTime(tabs);
  let html = '';
  
  const labels = {
    today: '今天',
    yesterday: '昨天',
    thisWeek: '本周',
    older: '更早'
  };
  
  for (const [period, periodTabs] of Object.entries(groups)) {
    if (periodTabs.length === 0) continue;
    
    html += `
      <div class="tab-group">
        <div class="group-header">
          <div class="group-title">
            <span class="collapse-icon">▼</span>
            <span class="group-name">${labels[period]}</span>
            <span class="group-count">${periodTabs.length}</span>
          </div>
        </div>
        <div class="group-tabs expanded">
          ${periodTabs.map(tab => renderTabItem(tab)).join('')}
        </div>
      </div>
    `;
  }
  
  return html;
}

// 渲染单个标签页
function renderTabItem(tab) {
  const statusIcon = tab.discarded ? '💤' : (tab.pinned ? '📌' : '');
  
  return `
    <div class="tab-item ${tab.discarded ? 'discarded' : ''}" data-tab-id="${tab.id}">
      <input type="checkbox" class="tab-checkbox">
      ${tab.favIconUrl ? 
        `<img src="${tab.favIconUrl}" class="tab-favicon" alt="">` : 
        '<span class="tab-favicon">📄</span>'}
      <div class="tab-info">
        <div class="tab-title">${escapeHtml(tab.title)}</div>
        <div class="tab-url">${escapeHtml(tab.url)}</div>
      </div>
      <div class="tab-status">
        ${statusIcon ? `<span class="tab-status-icon">${statusIcon}</span>` : ''}
      </div>
      <div class="tab-actions">
        ${!tab.discarded ? 
          `<button class="tab-action-btn suspend-btn" title="休眠">💤</button>` : 
          `<button class="tab-action-btn suspend-btn" title="恢复">🔄</button>`}
        <button class="tab-action-btn close-btn danger" title="关闭">✕</button>
      </div>
    </div>
  `;
}

// 渲染会话列表
function renderSessions() {
  if (sessions.length === 0) {
    elements.sessionsList.innerHTML = `
      <div class="empty-state">
        <div class="empty-icon">💾</div>
        <p>暂无保存的会话</p>
      </div>
    `;
    return;
  }
  
  elements.sessionsList.innerHTML = sessions.map(session => `
    <div class="session-card">
      <div class="session-name">${escapeHtml(session.name)}</div>
      <div class="session-info">${session.tabs.length} 个标签页</div>
      <div class="session-meta">保存于 ${formatDate(session.createdAt)}</div>
      <div class="session-actions">
        <button class="session-btn" data-action="restore" data-id="${session.id}">恢复</button>
        <button class="session-btn" data-action="export" data-id="${session.id}">导出</button>
        <button class="session-btn danger" data-action="delete" data-id="${session.id}">删除</button>
      </div>
    </div>
  `).join('');
  
  // 添加会话按钮事件
  document.querySelectorAll('.session-btn').forEach(btn => {
    btn.addEventListener('click', () => {
      const action = btn.dataset.action;
      const sessionId = btn.dataset.id;
      
      if (action === 'restore') {
        handleRestoreSession(sessionId);
      } else if (action === 'export') {
        handleExportSession(sessionId);
      } else if (action === 'delete') {
        handleDeleteSession(sessionId);
      }
    });
  });
}

// 按域名分组
function groupTabsByDomain(tabs) {
  const groups = {};
  
  tabs.forEach(tab => {
    try {
      const url = new URL(tab.url);
      const domain = url.hostname || 'other';
      
      if (!groups[domain]) {
        groups[domain] = [];
      }
      groups[domain].push(tab);
    } catch (error) {
      if (!groups['other']) {
        groups['other'] = [];
      }
      groups['other'].push(tab);
    }
  });
  
  return groups;
}

// 按时间分组
function groupTabsByTime(tabs) {
  const now = Date.now();
  const todayStart = new Date().setHours(0, 0, 0, 0);
  const yesterdayStart = todayStart - 24 * 60 * 60 * 1000;
  const weekStart = todayStart - 7 * 24 * 60 * 60 * 1000;
  
  const groups = {
    today: [],
    yesterday: [],
    thisWeek: [],
    older: []
  };
  
  tabs.forEach(tab => {
    const lastAccessed = tab.lastAccessed || 0;
    
    if (lastAccessed >= todayStart) {
      groups.today.push(tab);
    } else if (lastAccessed >= yesterdayStart) {
      groups.yesterday.push(tab);
    } else if (lastAccessed >= weekStart) {
      groups.thisWeek.push(tab);
    } else {
      groups.older.push(tab);
    }
  });
  
  return groups;
}

// 搜索处理
function handleSearch(e) {
  const query = e.target.value.toLowerCase().trim();
  
  elements.clearSearch.style.display = query ? 'block' : 'none';
  
  if (!query) {
    renderTabs();
    return;
  }
  
  const filtered = allTabs.filter(tab => {
    return tab.title.toLowerCase().includes(query) || 
           tab.url.toLowerCase().includes(query);
  });
  
  renderTabs(filtered);
}

// 清除搜索
function clearSearch() {
  elements.searchInput.value = '';
  elements.clearSearch.style.display = 'none';
  renderTabs();
}

// 打开标签页
async function openTab(tabId) {
  const tab = allTabs.find(t => t.id === tabId);
  if (!tab) return;
  
  try {
    // 如果标签页已休眠，先恢复
    if (tab.discarded) {
      await sendMessage({ action: 'restoreTab', tabId });
    }
    
    // 激活标签页
    await chrome.tabs.update(tabId, { active: true });
    await chrome.windows.update(tab.windowId, { focused: true });
  } catch (error) {
    console.error('Open tab error:', error);
  }
}

// 休眠标签页
async function handleSuspendTab(tabId) {
  const tab = allTabs.find(t => t.id === tabId);
  if (!tab) return;
  
  try {
    if (tab.discarded) {
      await sendMessage({ action: 'restoreTab', tabId });
    } else {
      await sendMessage({ action: 'suspendTab', tabId });
    }
    
    await loadData();
    renderTabs();
    showNotification(tab.discarded ? '标签页已恢复' : '标签页已休眠', 'success');
  } catch (error) {
    console.error('Suspend tab error:', error);
    showNotification('操作失败', 'error');
  }
}

// 关闭标签页
async function handleCloseTab(tabId) {
  try {
    await sendMessage({ action: 'closeTab', tabId });
    allTabs = allTabs.filter(t => t.id !== tabId);
    renderTabs();
    await loadData();
    showNotification('标签页已关闭', 'success');
  } catch (error) {
    console.error('Close tab error:', error);
    showNotification('关闭失败', 'error');
  }
}

// 休眠所有非活跃标签页
async function handleSuspendAll() {
  try {
    const result = await sendMessage({ action: 'suspendAllInactive' });
    if (result.success) {
      await loadData();
      renderTabs();
      showNotification(`已休眠 ${result.suspended} 个标签页`, 'success');
    }
  } catch (error) {
    console.error('Suspend all error:', error);
    showNotification('操作失败', 'error');
  }
}

// 关闭重复标签页
async function handleCloseDuplicates() {
  try {
    const result = await sendMessage({ action: 'closeDuplicateTabs' });
    if (result.success) {
      await loadData();
      renderTabs();
      showNotification(`已关闭 ${result.closed} 个重复标签页`, 'success');
    }
  } catch (error) {
    console.error('Close duplicates error:', error);
    showNotification('操作失败', 'error');
  }
}

// 保存会话
async function handleSaveSession() {
  const name = elements.sessionName.value.trim();
  
  if (!name) {
    showNotification('请输入会话名称', 'warning');
    return;
  }
  
  try {
    const result = await sendMessage({ action: 'saveSession', name });
    if (result.success) {
      elements.saveSessionModal.classList.remove('active');
      sessions = await sendMessage({ action: 'getSessions' });
      renderSessions();
      showNotification('会话已保存', 'success');
    }
  } catch (error) {
    console.error('Save session error:', error);
    showNotification('保存失败', 'error');
  }
}

// 恢复会话
async function handleRestoreSession(sessionId) {
  try {
    const result = await sendMessage({ action: 'restoreSession', sessionId });
    if (result.success) {
      await loadData();
      renderTabs();
      showNotification(`已恢复 ${result.restored} 个标签页`, 'success');
    }
  } catch (error) {
    console.error('Restore session error:', error);
    showNotification('恢复失败', 'error');
  }
}

// 删除会话
async function handleDeleteSession(sessionId) {
  if (!confirm('确定要删除这个会话吗？')) return;
  
  try {
    const result = await sendMessage({ action: 'deleteSession', sessionId });
    if (result.success) {
      sessions = sessions.filter(s => s.id !== sessionId);
      renderSessions();
      showNotification('会话已删除', 'success');
    }
  } catch (error) {
    console.error('Delete session error:', error);
    showNotification('删除失败', 'error');
  }
}

// 导出会话
async function handleExportSession(sessionId) {
  try {
    const result = await sendMessage({ action: 'exportSession', sessionId, format: 'markdown' });
    if (result.success) {
      downloadFile(result.content, result.filename, result.mimeType);
      showNotification('导出成功', 'success');
    }
  } catch (error) {
    console.error('Export session error:', error);
    showNotification('导出失败', 'error');
  }
}

// 导出所有标签页
async function handleExportAll(format) {
  elements.exportModal.classList.remove('active');
  
  try {
    const session = {
      name: 'Current Tabs',
      tabs: allTabs.map(t => ({ title: t.title, url: t.url, favIconUrl: t.favIconUrl })),
      createdAt: Date.now()
    };
    
    let content, filename, mimeType;
    
    if (format === 'json') {
      content = JSON.stringify(session, null, 2);
      filename = `tabs-${Date.now()}.json`;
      mimeType = 'application/json';
    } else {
      content = `# Current Tabs\n\nExported: ${new Date().toLocaleString()}\n\n## Tabs\n\n`;
      session.tabs.forEach((tab, i) => {
        content += `${i + 1}. [${tab.title}](${tab.url})\n`;
      });
      filename = `tabs-${Date.now()}.md`;
      mimeType = 'text/markdown';
    }
    
    downloadFile(content, filename, mimeType);
    showNotification('导出成功', 'success');
  } catch (error) {
    console.error('Export all error:', error);
    showNotification('导出失败', 'error');
  }
}

// 保存设置
async function saveSettings() {
  const newSettings = {
    autoSuspendEnabled: elements.autoSuspendEnabled.checked,
    suspendAfterMinutes: parseInt(elements.suspendAfterMinutes.value) || 30,
    excludePinned: elements.excludePinned.checked,
    excludeAudible: elements.excludeAudible.checked
  };
  
  try {
    await sendMessage({ action: 'updateSettings', settings: newSettings });
    settings = newSettings;
    elements.settingsModal.classList.remove('active');
    showNotification('设置已保存', 'success');
  } catch (error) {
    console.error('Save settings error:', error);
    showNotification('保存失败', 'error');
  }
}

// 更新设置 UI
function updateSettingsUI() {
  elements.autoSuspendEnabled.checked = settings.autoSuspendEnabled !== false;
  elements.suspendAfterMinutes.value = settings.suspendAfterMinutes || 30;
  elements.excludePinned.checked = settings.excludePinned !== false;
  elements.excludeAudible.checked = settings.excludeAudible !== false;
}

// 下载文件
function downloadFile(content, filename, mimeType) {
  const blob = new Blob([content], { type: mimeType });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}

// 显示通知
function showNotification(message, type = 'info') {
  // 创建通知元素
  const notification = document.createElement('div');
  notification.style.cssText = `
    position: fixed;
    top: 20px;
    right: 20px;
    padding: 12px 20px;
    background: ${type === 'success' ? '#22c55e' : type === 'error' ? '#ef4444' : type === 'warning' ? '#f59e0b' : '#3b82f6'};
    color: white;
    border-radius: 8px;
    font-size: 14px;
    z-index: 2000;
    animation: slideIn 0.3s ease-out;
    box-shadow: 0 4px 12px rgba(0,0,0,0.3);
  `;
  notification.textContent = message;
  
  document.body.appendChild(notification);
  
  setTimeout(() => {
    notification.style.animation = 'slideOut 0.3s ease-out';
    setTimeout(() => notification.remove(), 300);
  }, 3000);
}

// HTML 转义
function escapeHtml(text) {
  const div = document.createElement('div');
  div.textContent = text || '';
  return div.innerHTML;
}

// 日期格式化
function formatDate(timestamp) {
  const date = new Date(timestamp);
  return date.toLocaleDateString('zh-CN', { 
    year: 'numeric', 
    month: 'short', 
    day: 'numeric',
    hour: '2-digit',
    minute: '2-digit'
  });
}

// 防抖函数
function debounce(func, wait) {
  let timeout;
  return function executedFunction(...args) {
    const later = () => {
      clearTimeout(timeout);
      func(...args);
    };
    clearTimeout(timeout);
    timeout = setTimeout(later, wait);
  };
}

// 添加动画样式
const style = document.createElement('style');
style.textContent = `
  @keyframes slideIn {
    from {
      transform: translateX(100%);
      opacity: 0;
    }
    to {
      transform: translateX(0);
      opacity: 1;
    }
  }
  @keyframes slideOut {
    from {
      transform: translateX(0);
      opacity: 1;
    }
    to {
      transform: translateX(100%);
      opacity: 0;
    }
  }
`;
document.head.appendChild(style);

console.log('Smart Tab Manager popup loaded');
