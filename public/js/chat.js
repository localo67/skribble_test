// Chat module
let chatMessages, chatInput, chatSend;
let chatDisabled = false;
let chatInitialized = false;

function initChat() {
  if (chatInitialized) return;
  chatInitialized = true;

  chatMessages = document.getElementById('chatMessages');
  chatInput = document.getElementById('chatInput');
  chatSend = document.getElementById('chatSend');

  chatSend.addEventListener('click', sendMessage);
  chatInput.addEventListener('keydown', (e) => {
    if (e.key === 'Enter') sendMessage();
  });
}

function addChatMessage(type, text, name) {
  if (!chatMessages) return;

  const div = document.createElement('div');
  div.className = `chat-message ${type}`;

  switch (type) {
    case 'system':
      div.textContent = text;
      break;
    case 'correct':
      div.textContent = text;
      break;
    case 'close':
      div.innerHTML = `<span class="msg-name">${escapeHtml(name || '')}:</span> ${escapeHtml(text)} <span style="color: #d29922">(presque !)</span>`;
      break;
    case 'guessed-chat':
      div.innerHTML = `<span class="msg-name">${escapeHtml(name || '')}:</span> ${escapeHtml(text)}`;
      break;
    default:
      div.innerHTML = `<span class="msg-name">${escapeHtml(name || '')}:</span> ${escapeHtml(text)}`;
  }

  chatMessages.appendChild(div);
  chatMessages.scrollTop = chatMessages.scrollHeight;
}

function escapeHtmlChat(str) {
  const div = document.createElement('div');
  div.textContent = str;
  return div.innerHTML;
}

function sendMessage() {
  if (chatDisabled) return;
  const text = chatInput.value.trim();
  if (!text) return;
  socket.emit('guess', text);
  chatInput.value = '';
}

function setChatDisabled(disabled) {
  chatDisabled = disabled;
  if (chatInput) {
    chatInput.disabled = disabled;
    chatInput.placeholder = disabled ? 'Tu dessines ! Pas de chat.' : 'Devine le mot...';
  }
}
