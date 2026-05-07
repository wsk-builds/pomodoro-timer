const { app, BrowserWindow, Tray, Menu, Notification, ipcMain, nativeImage } = require('electron');
const path = require('path');
const IPC = require('./constants');

app.setAppUserModelId('com.pomodoro.timer');

let win = null;
let tray = null;
let isQuitting = false;

const gotTheLock = app.requestSingleInstanceLock();

if (!gotTheLock) {
  app.quit();
} else {
  app.on('second-instance', () => {
    if (win) {
      if (win.isMinimized()) win.restore();
      win.show();
      win.focus();
    }
  });
}

function showWindow() {
  if (win) {
    win.show();
    win.focus();
  }
}

function createTrayIcon() {
  // 16x16 红色圆形图标
  const size = 16;
  const buf = Buffer.alloc(size * size * 4);
  const cx = size / 2, cy = size / 2, r = 6;
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const dx = x - cx, dy = y - cy;
      const dist = Math.sqrt(dx * dx + dy * dy);
      const i = (y * size + x) * 4;
      if (dist <= r) {
        buf[i] = 233;
        buf[i + 1] = 69;
        buf[i + 2] = 96;
        buf[i + 3] = 255;
      }
    }
  }
  return nativeImage.createFromBuffer(buf, { width: size, height: size });
}

const trayIcon = createTrayIcon();

function createWindow() {
  win = new BrowserWindow({
    width: 420,
    height: 600,
    minWidth: 360,
    minHeight: 520,
    resizable: true,
    frame: true,
    backgroundColor: '#0f0f1a',
    icon: trayIcon,
    webPreferences: {
      preload: path.join(__dirname, 'preload.js'),
      contextIsolation: true,
      nodeIntegration: false
    }
  });

  win.loadFile('index.html');

  win.on('close', (e) => {
    if (!isQuitting) {
      e.preventDefault();
      win.hide();
    }
  });
}

function createTray() {
  tray = new Tray(trayIcon);
  tray.setToolTip('番茄钟');
  const contextMenu = Menu.buildFromTemplate([
    { label: '显示', click: showWindow },
    { type: 'separator' },
    {
      label: '退出',
      click: () => {
        isQuitting = true;
        app.quit();
      }
    }
  ]);
  tray.setContextMenu(contextMenu);
  tray.on('click', showWindow);
}

ipcMain.on(IPC.IPC_SET_ALWAYS_ON_TOP, (_event, value) => {
  if (win) win.setAlwaysOnTop(value);
});

ipcMain.on(IPC.IPC_SHOW_NOTIFICATION, (_event, title, body) => {
  if (Notification.isSupported()) {
    new Notification({ title, body }).show();
  }
});

ipcMain.on(IPC.IPC_FOCUS_WINDOW, showWindow);

app.whenReady().then(() => {
  createWindow();
  createTray();
});

app.on('window-all-closed', () => {
  // Windows 下保持托盘运行
});

app.on('before-quit', () => {
  isQuitting = true;
});
