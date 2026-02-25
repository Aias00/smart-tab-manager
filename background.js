// Smart Tab Manager - Background Service Worker

// 初始化扩展
chrome.runtime.onInstalled.addListener(() => {
  console.log('Smart Tab Manager installed');
  
  // 创建自动休眠闹钟（每5分钟检查一次）
  chrome.alarms.create('autoSuspend', { periodInMinutes: 5 });
  
  // 初始化存储
  initializeStorage();
});

// 初始化存储
async function initializeStorage() {
  const data = await chrome.storage.local.get(['sessions', 'settings', 'tabStats']);
  
  if (!data.sessions) {
    await chrome.storage.local.set({ sessions: [] });
  }
  
  if (!data.settings) {
    await chrome.storage.local.set({
      settings: {
        autoSuspendEnabled: true,
        suspendAfterMinutes: 30,
        excludePinned: true,
        excludeAudible: true
      }
    });
  }
  
  if (!data.tabStats) {
    await chrome.storage.local.set({ tabStats: {} });
  }
}

// 自动休眠闹钟监听器
chrome.alarms.onAlarm.addListener(async (alarm) => {
  if (alarm.name === 'autoSuspend') {
    await autoSuspendTabs();
  }
});

// 自动休眠未使用的标签页
async function autoSuspendTabs() {
  const data = await chrome.storage.local.get('settings');
  const settings = data.settings || {};
  
  if (!settings.autoSuspendEnabled) return;
  
  const suspendAfterMs = (settings.suspendAfterMinutes || 30) * 60 * 1000;
  const now = Date.now();
  
  try {
    const tabs = await chrome.tabs.query({ active: false });
    
    for (const tab of tabs) {
      // 跳过固定标签页
      if (settings.excludePinned && tab.pinned) continue;
      
      // 跳过正在播放音频的标签页
      if (settings.excludeAudible && tab.audible) continue;
      
      // 跳过已休眠的标签页
      if (tab.discarded) continue;
      
      // 跳过特殊页面
      if (!tab.url || tab.url.startsWith('chrome://') || tab.url.startsWith('chrome-extension://')) continue;
      
      const lastAccessed = tab.lastAccessed || 0;
      const inactiveTime = now - lastAccessed;
      
      if (inactiveTime > suspendAfterMs) {
        try {
          await chrome.tabs.discard(tab.id);
          console.log(`Suspended tab: ${tab.title}`);
        } catch (error) {
          console.error(`Failed to suspend tab ${tab.id}:`, error);
        }
      }
    }
    
    // 更新统计
    await updateStats();
  } catch (error) {
    console.error('Auto suspend error:', error);
  }
}

// 更新统计信息
async function updateStats() {
  try {
    const allTabs = await chrome.tabs.query({});
    const activeTabs = allTabs.filter(t => !t.discarded);
    const discardedTabs = allTabs.filter(t => t.discarded);
    
    // 估算内存占用（每个活跃标签页约 50MB）
    const estimatedMemory = activeTabs.length * 50;
    
    await chrome.storage.local.set({
      tabStats: {
        totalTabs: allTabs.length,
        activeTabs: activeTabs.length,
        discardedTabs: discardedTabs.length,
        estimatedMemoryMB: estimatedMemory,
        lastUpdated: Date.now()
      }
    });
  } catch (error) {
    console.error('Update stats error:', error);
  }
}

// 监听标签页更新
chrome.tabs.onUpdated.addListener(async (tabId, changeInfo, tab) => {
  if (changeInfo.status === 'complete') {
    await updateStats();
  }
});

// 监听标签页关闭
chrome.tabs.onRemoved.addListener(async () => {
  await updateStats();
});

// 监听标签页创建
chrome.tabs.onCreated.addListener(async () => {
  await updateStats();
});

// 消息处理
chrome.runtime.onMessage.addListener((request, sender, sendResponse) => {
  handleMessage(request).then(sendResponse);
  return true; // 保持消息通道开启
});

// 处理消息
async function handleMessage(request) {
  switch (request.action) {
    case 'getStats':
      return await getStats();
    
    case 'getAllTabs':
      return await getAllTabs();
    
    case 'suspendTab':
      return await suspendTab(request.tabId);
    
    case 'suspendAllInactive':
      return await suspendAllInactive();
    
    case 'restoreTab':
      return await restoreTab(request.tabId);
    
    case 'closeTab':
      return await closeTab(request.tabId);
    
    case 'closeDuplicateTabs':
      return await closeDuplicateTabs();
    
    case 'saveSession':
      return await saveSession(request.name);
    
    case 'getSessions':
      return await getSessions();
    
    case 'restoreSession':
      return await restoreSession(request.sessionId);
    
    case 'deleteSession':
      return await deleteSession(request.sessionId);
    
    case 'exportSession':
      return await exportSession(request.sessionId, request.format);
    
    case 'getSettings':
      return await getSettings();
    
    case 'updateSettings':
      return await updateSettings(request.settings);
    
    case 'groupTabsByDomain':
      return await groupTabsByDomain(request.tabIds);
    
    default:
      return { error: 'Unknown action' };
  }
}

// 获取统计信息
async function getStats() {
  const data = await chrome.storage.local.get('tabStats');
  return data.tabStats || {};
}

// 获取所有标签页
async function getAllTabs() {
  const tabs = await chrome.tabs.query({});
  return tabs.map(tab => ({
    id: tab.id,
    title: tab.title,
    url: tab.url,
    favIconUrl: tab.favIconUrl,
    discarded: tab.discarded,
    pinned: tab.pinned,
    lastAccessed: tab.lastAccessed,
    windowId: tab.windowId
  }));
}

// 休眠单个标签页
async function suspendTab(tabId) {
  try {
    await chrome.tabs.discard(tabId);
    await updateStats();
    return { success: true };
  } catch (error) {
    return { error: error.message };
  }
}

// 休眠所有非活跃标签页
async function suspendAllInactive() {
  try {
    const tabs = await chrome.tabs.query({ active: false });
    let suspended = 0;
    
    for (const tab of tabs) {
      if (!tab.discarded && !tab.pinned && !tab.audible) {
        try {
          await chrome.tabs.discard(tab.id);
          suspended++;
        } catch (error) {
          console.error(`Failed to suspend tab ${tab.id}:`, error);
        }
      }
    }
    
    await updateStats();
    return { success: true, suspended };
  } catch (error) {
    return { error: error.message };
  }
}

// 恢复标签页
async function restoreTab(tabId) {
  try {
    const tab = await chrome.tabs.get(tabId);
    if (tab.discarded) {
      await chrome.tabs.reload(tabId);
    }
    return { success: true };
  } catch (error) {
    return { error: error.message };
  }
}

// 关闭标签页
async function closeTab(tabId) {
  try {
    await chrome.tabs.remove(tabId);
    await updateStats();
    return { success: true };
  } catch (error) {
    return { error: error.message };
  }
}

// 关闭重复标签页
async function closeDuplicateTabs() {
  try {
    const tabs = await chrome.tabs.query({});
    const urlMap = new Map();
    const duplicates = [];
    
    for (const tab of tabs) {
      if (tab.url && !tab.url.startsWith('chrome://')) {
        if (urlMap.has(tab.url)) {
          duplicates.push(tab.id);
        } else {
          urlMap.set(tab.url, tab.id);
        }
      }
    }
    
    if (duplicates.length > 0) {
      await chrome.tabs.remove(duplicates);
    }
    
    await updateStats();
    return { success: true, closed: duplicates.length };
  } catch (error) {
    return { error: error.message };
  }
}

// 保存会话
async function saveSession(name) {
  try {
    const tabs = await chrome.tabs.query({});
    const session = {
      id: Date.now().toString(),
      name: name || `Session ${new Date().toLocaleString()}`,
      tabs: tabs.map(t => ({
        title: t.title,
        url: t.url,
        favIconUrl: t.favIconUrl
      })),
      createdAt: Date.now()
    };
    
    const data = await chrome.storage.local.get('sessions');
    const sessions = data.sessions || [];
    sessions.push(session);
    await chrome.storage.local.set({ sessions });
    
    return { success: true, session };
  } catch (error) {
    return { error: error.message };
  }
}

// 获取所有会话
async function getSessions() {
  const data = await chrome.storage.local.get('sessions');
  return data.sessions || [];
}

// 恢复会话
async function restoreSession(sessionId) {
  try {
    const data = await chrome.storage.local.get('sessions');
    const sessions = data.sessions || [];
    const session = sessions.find(s => s.id === sessionId);
    
    if (!session) {
      return { error: 'Session not found' };
    }
    
    for (const tab of session.tabs) {
      await chrome.tabs.create({ url: tab.url, active: false });
    }
    
    return { success: true, restored: session.tabs.length };
  } catch (error) {
    return { error: error.message };
  }
}

// 删除会话
async function deleteSession(sessionId) {
  try {
    const data = await chrome.storage.local.get('sessions');
    const sessions = data.sessions || [];
    const filtered = sessions.filter(s => s.id !== sessionId);
    await chrome.storage.local.set({ sessions: filtered });
    
    return { success: true };
  } catch (error) {
    return { error: error.message };
  }
}

// 导出会话
async function exportSession(sessionId, format) {
  try {
    const data = await chrome.storage.local.get('sessions');
    const sessions = data.sessions || [];
    const session = sessions.find(s => s.id === sessionId);
    
    if (!session) {
      return { error: 'Session not found' };
    }
    
    let content, filename, mimeType;
    
    if (format === 'json') {
      content = JSON.stringify(session, null, 2);
      filename = `${session.name}.json`;
      mimeType = 'application/json';
    } else {
      // Markdown 格式
      content = `# ${session.name}\n\nCreated: ${new Date(session.createdAt).toLocaleString()}\n\n## Tabs\n\n`;
      session.tabs.forEach((tab, i) => {
        content += `${i + 1}. [${tab.title}](${tab.url})\n`;
      });
      filename = `${session.name}.md`;
      mimeType = 'text/markdown';
    }
    
    return { success: true, content, filename, mimeType };
  } catch (error) {
    return { error: error.message };
  }
}

// 获取设置
async function getSettings() {
  const data = await chrome.storage.local.get('settings');
  return data.settings || {};
}

// 更新设置
async function updateSettings(settings) {
  await chrome.storage.local.set({ settings });
  return { success: true };
}

// 按域名分组标签页
async function groupTabsByDomain(tabIds) {
  try {
    if (!tabIds || tabIds.length === 0) {
      return { error: 'No tabs provided' };
    }
    
    // 创建新分组
    const groupId = await chrome.tabs.group({ tabIds });
    
    // 获取第一个标签页的域名作为分组标题
    const tab = await chrome.tabs.get(tabIds[0]);
    const domain = new URL(tab.url).hostname;
    
    // 设置分组标题和颜色
    await chrome.tabGroups.update(groupId, {
      title: domain,
      color: getRandomColor()
    });
    
    return { success: true, groupId };
  } catch (error) {
    return { error: error.message };
  }
}

// 获取随机颜色
function getRandomColor() {
  const colors = ['grey', 'blue', 'red', 'yellow', 'green', 'pink', 'purple', 'cyan', 'orange'];
  return colors[Math.floor(Math.random() * colors.length)];
}

console.log('Smart Tab Manager background service worker loaded');
