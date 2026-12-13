// Apps people can connect from the bottom-left corner.
// url: where "Continue" sends them to sign in. tags: the interests it suits.
// glyph: one of the icon names in GLYPHS. color: the tile colour. ink: the icon colour.
// kind: the group it shows in (KINDS); apps without one are in "More apps".

export const GLYPHS = {
  mail: '<rect x="3" y="5" width="18" height="14" rx="2"/><path d="m3.5 7 8.5 6 8.5-6"/>',
  calendar: '<rect x="3" y="5" width="18" height="16" rx="2"/><path d="M3 10h18M8 3v4M16 3v4"/>',
  folder: '<path d="M3 7a2 2 0 0 1 2-2h4l2 2h8a2 2 0 0 1 2 2v8a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z"/>',
  play: '<rect x="3" y="5" width="18" height="14" rx="4"/><path d="m10 9 5 3-5 3z"/>',
  map: '<path d="M12 21s7-6.2 7-12a7 7 0 0 0-14 0c0 5.8 7 12 7 12z"/><circle cx="12" cy="9" r="2.5"/>',
  cloud: '<path d="M7 18a4 4 0 0 1-.6-7.96A6 6 0 0 1 17.8 11.5 3.5 3.5 0 0 1 17.5 18z"/>',
  chat: '<path d="M4 5h16v11H9l-5 4z"/><path d="M8 9.5h8M8 12.5h5"/>',
  music: '<path d="M9 18V6l11-2v12"/><circle cx="6.5" cy="18" r="2.5"/><circle cx="17.5" cy="16" r="2.5"/>',
  note: '<path d="M6 3h9l4 4v14H6z"/><path d="M14 3v5h5M9 12h7M9 16h7"/>',
  code: '<path d="m8 7-5 5 5 5M16 7l5 5-5 5"/>',
  check: '<rect x="3" y="3" width="18" height="18" rx="4"/><path d="m8 12 3 3 5-6"/>',
  board: '<rect x="3" y="3" width="18" height="18" rx="3"/><path d="M8 7v9M15.5 7v5"/>',
  book: '<path d="M5 4.5A1.5 1.5 0 0 1 6.5 3H19v15H6.5A1.5 1.5 0 0 0 5 19.5z"/><path d="M5 19.5A1.5 1.5 0 0 0 6.5 21H19v-3"/>',
  globe: '<circle cx="12" cy="12" r="9"/><path d="M3 12h18M12 3a14 14 0 0 1 0 18M12 3a14 14 0 0 0 0 18"/>',
  learn: '<path d="m2 9 10-5 10 5-10 5z"/><path d="M6 11v5c3.5 2.5 8.5 2.5 12 0v-5M22 9v5"/>',
  camera: '<rect x="3" y="6" width="18" height="14" rx="3"/><circle cx="12" cy="13" r="3.5"/><path d="M8.5 6 10 4h4l1.5 2"/>',
  pin: '<circle cx="12" cy="9" r="5.5"/><path d="M12 14.5V21"/>',
  pen: '<path d="M4 20l1-4L16 5l3 3L8 19z"/><path d="m13.5 7.5 3 3"/>',
  video: '<rect x="3" y="7" width="12" height="10" rx="2"/><path d="m15 11 6-3v8l-6-3z"/>',
  pulse: '<path d="M3 12h4l2-5 4 10 2-5h6"/>',
  game: '<rect x="2" y="7" width="20" height="10" rx="5"/><path d="M7 10.5v3M5.5 12h3"/><circle cx="15.5" cy="11" r=".8"/><circle cx="17.5" cy="13" r=".8"/>',
  sparkle: '<path d="M11 3l1.9 5.6L18.5 10.5l-5.6 1.9L11 18l-1.9-5.6L3.5 10.5l5.6-1.9z"/><path d="M18.5 15l.8 2.2 2.2.8-2.2.8-.8 2.2-.8-2.2-2.2-.8 2.2-.8z"/>',
  plane: '<path d="M21 4 3 11l6.5 2.5L12 20l3.5-5 4 3z"/><path d="m9.5 13.5 7-5"/>',
  cube: '<path d="M12 3 4 7.5v9L12 21l8-4.5v-9z"/><path d="m4 7.5 8 4.5 8-4.5M12 12v9"/>',
  search: '<circle cx="10.5" cy="10.5" r="6.5"/><path d="m20 20-4.8-4.8"/>',
  locate: '<circle cx="12" cy="12" r="7"/><circle cx="12" cy="12" r="2.5"/><path d="M12 2v3M12 19v3M2 12h3M19 12h3"/>',
  phone: '<rect x="7" y="2.5" width="10" height="19" rx="2.5"/><path d="M11 18.5h2"/>',
  tablet: '<rect x="4.5" y="3" width="15" height="18" rx="2.5"/><path d="M11 18h2"/>',
  laptop: '<rect x="4" y="5" width="16" height="11" rx="1.5"/><path d="M2 19h20"/>',
};

// The groups of Connect apps, in order, and words people might search for each.
export const KINDS = [
  { id: 'ai', name: 'AI assistants', words: 'ai assistant chatbot chat bot' },
  { id: 'messages', name: 'Messages', words: 'messages messenger chat text friends' },
  { id: 'megacode', name: 'For MEGAcode: code, games and 3D', words: 'megacode code coding program game games 3d engine model' },
  { id: 'devices', name: 'Find your devices', words: 'devices device phone iphone ipad mac macbook laptop tablet android find lost' },
  { id: '', name: 'More apps', words: '' },
];

export const APPS = [
  { id: 'gmail', name: 'Gmail', glyph: 'mail', color: '#EA4335', url: 'https://mail.google.com/', tags: ['planning'], desc: 'Email from Google', uses: ['Turn emails into to-do lists', 'Draft replies in your voice'] },
  { id: 'gcal', name: 'Google Calendar', glyph: 'calendar', color: '#4285F4', url: 'https://calendar.google.com/', tags: ['planning'], desc: 'Your schedule and events', uses: ['Plan around your free time', 'Suggest events to add'] },
  { id: 'gdrive', name: 'Google Drive', glyph: 'folder', color: '#1FA463', url: 'https://drive.google.com/', tags: ['reading'], desc: 'Docs, slides and files', uses: ['Summarize long documents', 'Find what you saved'] },
  { id: 'youtube', name: 'YouTube', glyph: 'play', color: '#FF0033', url: 'https://www.youtube.com/', tags: ['discovering'], desc: 'Videos and channels', uses: ['Find videos that explain a topic', 'Build a watch list for learning'] },
  { id: 'gmaps', name: 'Google Maps', glyph: 'map', color: '#34A853', url: 'https://www.google.com/maps', tags: ['planning', 'discovering'], desc: 'Places, routes and trips', uses: ['Plan routes and day trips', 'Discover places nearby'] },
  { id: 'outlook', name: 'Outlook', glyph: 'mail', color: '#0F6CBD', url: 'https://outlook.live.com/', tags: ['planning'], desc: 'Email and calendar from Microsoft', uses: ['Sort what needs a reply', 'Plan your week from your calendar'] },
  { id: 'onedrive', name: 'OneDrive', glyph: 'cloud', color: '#0364B8', url: 'https://onedrive.live.com/', tags: ['reading'], desc: 'Files and photos from Microsoft', uses: ['Summarize Word and PDF files', 'Find files fast'] },
  { id: 'teams', name: 'Microsoft Teams', glyph: 'chat', color: '#5B5FC7', url: 'https://teams.microsoft.com/', tags: ['planning'], desc: 'Chats and meetings', uses: ['Catch up on long chats', 'Prepare meeting notes'] },
  { id: 'icloud', name: 'iCloud', glyph: 'cloud', color: '#3693F3', url: 'https://www.icloud.com/', tags: ['planning'], desc: 'Notes, reminders and files from Apple', uses: ['Turn plans into reminders', 'Organize your notes'] },
  { id: 'applemusic', name: 'Apple Music', glyph: 'music', color: '#FA2D48', url: 'https://music.apple.com/', tags: ['discovering'], desc: 'Songs, albums and playlists', uses: ['Get music picks for studying', 'Discover new artists'] },
  { id: 'spotify', name: 'Spotify', glyph: 'music', color: '#1DB954', ink: '#000000', url: 'https://accounts.spotify.com/login', tags: ['discovering'], desc: 'Music and podcasts', uses: ['Make playlists for any mood', 'Find podcasts about your interests'] },
  { id: 'notion', name: 'Notion', glyph: 'note', color: '#F1F1EF', ink: '#191919', url: 'https://www.notion.so/login', tags: ['planning', 'reading'], desc: 'Notes, docs and wikis', uses: ['Turn ideas into organized pages', 'Summarize your notes'] },
  { id: 'slack', name: 'Slack', glyph: 'chat', color: '#611F69', url: 'https://slack.com/signin', tags: ['planning'], desc: 'Team chat', uses: ['Summarize busy channels', 'Draft clear messages'] },
  { id: 'discord', name: 'Discord', glyph: 'game', color: '#5865F2', url: 'https://discord.com/login', tags: ['discovering'], desc: 'Communities and voice chat', uses: ['Plan game nights with friends', 'Write server announcements'], kind: 'messages' },
  { id: 'github', name: 'GitHub', glyph: 'code', color: '#F0F6FC', ink: '#1F2328', url: 'https://github.com/login', tags: ['discovering'], desc: 'Code and projects. Unlocks MEGAcode', uses: ['Unlocks MEGAcode, the level that builds whole apps and realistic games', 'Step-by-step help putting your games online with GitHub Pages'], kind: 'megacode' },
  { id: 'dropbox', name: 'Dropbox', glyph: 'folder', color: '#0061FE', url: 'https://www.dropbox.com/login', tags: ['reading'], desc: 'Cloud storage', uses: ['Summarize shared files', 'Keep projects organized'] },
  { id: 'trello', name: 'Trello', glyph: 'board', color: '#0C66E4', url: 'https://trello.com/login', tags: ['planning'], desc: 'Boards and cards', uses: ['Turn a plan into cards', 'Spot what is overdue'] },
  { id: 'todoist', name: 'Todoist', glyph: 'check', color: '#E44332', url: 'https://app.todoist.com/auth/login', tags: ['planning'], desc: 'To-do lists', uses: ['Break goals into tasks', 'Plan a realistic day'] },
  { id: 'goodreads', name: 'Goodreads', glyph: 'book', color: '#F4F1EA', ink: '#382110', url: 'https://www.goodreads.com/user/sign_in', tags: ['reading'], desc: 'Books you read and want to read', uses: ['Get picks based on books you loved', 'Plan your reading goal'] },
  { id: 'kindle', name: 'Kindle', glyph: 'book', color: '#FF9900', ink: '#111111', url: 'https://read.amazon.com/', tags: ['reading'], desc: 'E-books from Amazon', uses: ['Recap where you left off', 'Explain tricky chapters'] },
  { id: 'duolingo', name: 'Duolingo', glyph: 'globe', color: '#58CC02', ink: '#0B2600', url: 'https://www.duolingo.com/', tags: ['discovering'], desc: 'Language lessons', uses: ['Practice conversations', 'Explain grammar you got wrong'] },
  { id: 'khan', name: 'Khan Academy', glyph: 'learn', color: '#14BF96', ink: '#002B22', url: 'https://www.khanacademy.org/login', tags: ['discovering', 'reading'], desc: 'Free lessons and practice', uses: ['Explain lessons another way', 'Make practice quizzes'] },
  { id: 'pinterest', name: 'Pinterest', glyph: 'pin', color: '#E60023', url: 'https://www.pinterest.com/login/', tags: ['discovering'], desc: 'Ideas and inspiration', uses: ['Turn saved ideas into a project plan', 'Find new ideas to try'] },
  { id: 'instagram', name: 'Instagram', glyph: 'camera', color: '#E1306C', url: 'https://www.instagram.com/accounts/login/', tags: ['discovering'], desc: 'Photos and videos', uses: ['Write captions', 'Plan posts'] },
  { id: 'whatsapp', name: 'WhatsApp', glyph: 'chat', color: '#25D366', ink: '#002D12', url: 'https://web.whatsapp.com/', tags: ['planning'], desc: 'Messages with friends and family', uses: ['Write the perfect message', 'Plan meetups'], kind: 'messages' },
  { id: 'figma', name: 'Figma', glyph: 'pen', color: '#A259FF', url: 'https://www.figma.com/login', tags: ['discovering'], desc: 'Design files', uses: ['Get feedback on designs', 'Write text for your screens'] },
  { id: 'zoom', name: 'Zoom', glyph: 'video', color: '#0B5CFF', url: 'https://zoom.us/signin', tags: ['planning'], desc: 'Video meetings', uses: ['Prepare an agenda', 'Turn notes into next steps'] },
  { id: 'strava', name: 'Strava', glyph: 'pulse', color: '#FC4C02', url: 'https://www.strava.com/login', tags: ['planning'], desc: 'Runs, rides and workouts', uses: ['Build a training plan', 'Track progress toward a goal'] },
  { id: 'steam', name: 'Steam', glyph: 'game', color: '#2A475E', url: 'https://store.steampowered.com/login/', tags: ['discovering'], desc: 'PC games', uses: ['Find games like your favorites', 'Plan a gaming budget'] },

  // AI assistants
  { id: 'chatgpt', name: 'ChatGPT', glyph: 'sparkle', color: '#10A37F', url: 'https://chatgpt.com/', tags: ['discovering', 'reading'], desc: 'AI chat from OpenAI', uses: ['Compare its answers with Amboola\'s', 'Bring a chat over and keep going here'], kind: 'ai' },
  { id: 'gemini', name: 'Gemini', glyph: 'sparkle', color: '#3C7BF4', url: 'https://gemini.google.com/', tags: ['discovering', 'reading'], desc: 'AI from Google', uses: ['Compare its answers with Amboola\'s', 'Bring a chat over and keep going here'], kind: 'ai' },
  { id: 'claude', name: 'Claude', glyph: 'sparkle', color: '#D97757', url: 'https://claude.ai/login', tags: ['discovering', 'reading'], desc: 'AI from Anthropic. Amboola 2.1 and 4.4 run on it', uses: ['Use Amboola right inside Claude', 'Bring a chat over and keep going here'], kind: 'ai' },
  { id: 'copilot', name: 'Microsoft Copilot', glyph: 'sparkle', color: '#0F6CBD', url: 'https://copilot.microsoft.com/', tags: ['discovering', 'planning'], desc: 'AI from Microsoft', uses: ['Compare its answers with Amboola\'s', 'Plan work you do in Word and Excel'], kind: 'ai' },
  { id: 'perplexity', name: 'Perplexity', glyph: 'search', color: '#20808D', url: 'https://www.perplexity.ai/', tags: ['discovering', 'reading'], desc: 'AI answers with sources', uses: ['Check facts from two places', 'Turn what you found into notes'], kind: 'ai' },
  { id: 'grok', name: 'Grok', glyph: 'sparkle', color: '#2B2B30', url: 'https://grok.com/', tags: ['discovering'], desc: 'AI from xAI', uses: ['Compare its answers with Amboola\'s', 'Bring a chat over and keep going here'], kind: 'ai' },
  { id: 'deepseek', name: 'DeepSeek', glyph: 'sparkle', color: '#4D6BFE', url: 'https://chat.deepseek.com/', tags: ['discovering'], desc: 'AI chat from DeepSeek', uses: ['Compare its answers with Amboola\'s', 'Bring a chat over and keep going here'], kind: 'ai' },
  { id: 'lechat', name: 'Le Chat', glyph: 'sparkle', color: '#FA520F', url: 'https://chat.mistral.ai/', tags: ['discovering'], desc: 'AI from Mistral', uses: ['Compare its answers with Amboola\'s', 'Bring a chat over and keep going here'], kind: 'ai' },

  // Messages
  { id: 'telegram', name: 'Telegram', glyph: 'plane', color: '#2AABEE', url: 'https://web.telegram.org/', tags: ['planning'], desc: 'Messages, groups and channels', uses: ['Write the perfect message', 'Sum up a long group chat you paste in'], kind: 'messages' },
  { id: 'messenger', name: 'Messenger', glyph: 'chat', color: '#0866FF', url: 'https://www.messenger.com/', tags: ['planning'], desc: 'Messages from Meta', uses: ['Write the perfect message', 'Plan meetups'], kind: 'messages' },
  { id: 'signal', name: 'Signal', glyph: 'chat', color: '#3A76F0', url: 'https://signal.org/download/', tags: ['planning'], desc: 'Private messages', uses: ['Write the perfect message', 'Plan meetups'], kind: 'messages' },
  { id: 'snapchat', name: 'Snapchat', glyph: 'camera', color: '#FFFC00', ink: '#111111', url: 'https://www.snapchat.com/web', tags: ['discovering'], desc: 'Snaps and chats with friends', uses: ['Write captions', 'Ideas for fun snaps'], kind: 'messages' },
  { id: 'viber', name: 'Viber', glyph: 'chat', color: '#7360F2', url: 'https://www.viber.com/en/download/', tags: ['planning'], desc: 'Messages and calls', uses: ['Write the perfect message', 'Plan meetups'], kind: 'messages' },

  // For MEGAcode: code, games and 3D
  { id: 'blender', name: 'Blender', glyph: 'cube', color: '#E87D0D', url: 'https://www.blender.org/download/', tags: ['discovering'], desc: '3D models and animation', uses: ['Python scripts that build 3D models for your games', 'Step-by-step help with modeling, materials and exporting to game engines'], kind: 'megacode' },
  { id: 'unreal', name: 'Unreal Engine', glyph: 'cube', color: '#1B1D2E', url: 'https://www.unrealengine.com/', tags: ['discovering'], desc: 'Realistic 3D games', uses: ['Blueprints and C++ for your game, explained step by step', 'Plan levels, cars and characters'], kind: 'megacode' },
  { id: 'unity', name: 'Unity', glyph: 'cube', color: '#F0F0F0', ink: '#111111', url: 'https://id.unity.com/', tags: ['discovering'], desc: '2D and 3D games', uses: ['C# scripts for players, enemies and menus', 'Fix errors from the Unity console'], kind: 'megacode' },
  { id: 'godot', name: 'Godot', glyph: 'game', color: '#478CBF', url: 'https://godotengine.org/download/', tags: ['discovering'], desc: 'A free game engine', uses: ['GDScript for your game, explained', 'Plan scenes and nodes'], kind: 'megacode' },
  { id: 'roblox', name: 'Roblox Studio', glyph: 'cube', color: '#E2231A', url: 'https://create.roblox.com/', tags: ['discovering'], desc: 'Make Roblox games', uses: ['Luau scripts for your Roblox game', 'Ideas for obbies, tycoons and simulators'], kind: 'megacode' },
  { id: 'vscode', name: 'Visual Studio Code', glyph: 'code', color: '#007ACC', url: 'https://vscode.dev/', tags: ['discovering'], desc: 'The code editor', uses: ['Explain errors in your code', 'Set up a project step by step'], kind: 'megacode' },
  { id: 'replit', name: 'Replit', glyph: 'code', color: '#F26207', url: 'https://replit.com/login', tags: ['discovering'], desc: 'Code and run apps in the browser', uses: ['Turn Amboola\'s code into a running app', 'Fix errors step by step'], kind: 'megacode' },
  { id: 'scratch', name: 'Scratch', glyph: 'game', color: '#FFAB19', ink: '#111111', url: 'https://scratch.mit.edu/', tags: ['discovering'], desc: 'Block coding for games and stories', uses: ['Step-by-step plans for Scratch games', 'Explain blocks and fix scripts'], kind: 'megacode' },
  { id: 'itch', name: 'itch.io', glyph: 'game', color: '#FA5C5C', url: 'https://itch.io/login', tags: ['discovering'], desc: 'Share your games online', uses: ['Write your game\'s page', 'Get your game ready to upload'], kind: 'megacode' },

  // Find your devices
  { id: 'findmy', name: 'Find My', glyph: 'locate', color: '#34C759', ink: '#002B0D', url: 'https://www.icloud.com/find', tags: ['planning'], desc: 'Find your iPhone, iPad, Mac and AirPods', uses: ['Step-by-step help finding a lost device', 'What to do if a device is stolen'], kind: 'devices' },
  { id: 'findmydevice', name: 'Find My Device', glyph: 'locate', color: '#4285F4', url: 'https://www.google.com/android/find', tags: ['planning'], desc: 'Find your Android phone or tablet', uses: ['Step-by-step help finding a lost device', 'What to do if a device is stolen'], kind: 'devices' },
  { id: 'msdevices', name: 'Microsoft devices', glyph: 'locate', color: '#0F6CBD', url: 'https://account.microsoft.com/devices', tags: ['planning'], desc: 'Find your Windows laptop', uses: ['Step-by-step help finding a lost laptop', 'Keep your devices safe'], kind: 'devices' },
];

// The device someone uses Amboola on, from the browser's own description of it.
// (A web page can't see the person's other devices or the apps on them.)
export function deviceFrom(ua = '', touchPoints = 0) {
  if (/iPad/.test(ua) || (/Macintosh/.test(ua) && touchPoints > 1)) return { name: 'iPad', glyph: 'tablet', type: 'tablet' };
  if (/iPhone|iPod/.test(ua)) return { name: 'iPhone', glyph: 'phone', type: 'phone' };
  if (/Android/.test(ua)) return /Mobile/.test(ua) ? { name: 'Android phone', glyph: 'phone', type: 'phone' } : { name: 'Android tablet', glyph: 'tablet', type: 'tablet' };
  if (/CrOS/.test(ua)) return { name: 'Chromebook', glyph: 'laptop', type: 'computer' };
  if (/Macintosh|Mac OS X/.test(ua)) return { name: 'Mac', glyph: 'laptop', type: 'computer' };
  if (/Windows/.test(ua)) return { name: 'Windows PC', glyph: 'laptop', type: 'computer' };
  if (/Linux/.test(ua)) return { name: 'Linux computer', glyph: 'laptop', type: 'computer' };
  return { name: 'device', glyph: 'laptop', type: 'computer' };
}

export const APP_NAMES = Object.fromEntries(APPS.map((a) => [a.id, a.name]));

export function appIcon(app, size = 40) {
  const ink = app.ink || '#ffffff';
  return `<span class="app-tile" style="--tile:${app.color};--tile-ink:${ink};width:${size}px;height:${size}px">` +
    `<svg viewBox="0 0 24 24" aria-hidden="true">${GLYPHS[app.glyph] || GLYPHS.globe}</svg></span>`;
}
