// Initialize Socket.IO connection
const socket = io();

// DOM elements
const usernameModal = document.getElementById('usernameModal');
const usernameInput = document.getElementById('usernameInput');
const joinButton = document.getElementById('joinButton');
const messagesContainer = document.getElementById('messagesContainer');
const messageInput = document.getElementById('messageInput');
const sendButton = document.getElementById('sendButton');
const userCount = document.getElementById('userCount');
const onlineUsers = document.getElementById('onlineUsers');
const emojiPicker = document.getElementById('emojiPicker');

// App state
let currentUsername = '';
let currentMessageId = null;

// Initialize app
document.addEventListener('DOMContentLoaded', () => {
    // Focus username input
    usernameInput.focus();
    
    // Setup event listeners
    setupEventListeners();
});

function setupEventListeners() {
    // Username modal events
    joinButton.addEventListener('click', joinChat);
    usernameInput.addEventListener('keypress', (e) => {
        if (e.key === 'Enter') {
            joinChat();
        }
    });
    
    // Message input events
    sendButton.addEventListener('click', sendMessage);
    messageInput.addEventListener('keypress', (e) => {
        if (e.key === 'Enter') {
            sendMessage();
        }
    });
    
    // Emoji picker events
    document.addEventListener('click', (e) => {
        if (!emojiPicker.contains(e.target) && !e.target.classList.contains('react-button')) {
            hideEmojiPicker();
        }
    });
    
    // Emoji selection
    emojiPicker.addEventListener('click', (e) => {
        if (e.target.classList.contains('emoji-option')) {
            const emoji = e.target.dataset.emoji;
            if (currentMessageId) {
                socket.emit('add_reaction', { messageId: currentMessageId, emoji });
                hideEmojiPicker();
            }
        }
    });
}

function joinChat() {
    const username = usernameInput.value.trim();
    if (username) {
        currentUsername = username;
        socket.emit('join_room', username);
        usernameModal.style.display = 'none';
        messageInput.focus();
    }
}

function sendMessage() {
    const text = messageInput.value.trim();
    if (text) {
        socket.emit('new_message', { text });
        messageInput.value = '';
    }
}

function formatTimestamp(isoString) {
    const date = new Date(isoString);
    return date.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
}

function createMessageElement(message) {
    const messageDiv = document.createElement('div');
    messageDiv.className = 'message';
    messageDiv.dataset.messageId = message.id;
    
    messageDiv.innerHTML = `
        <div class="message-header">
            <div class="username">${escapeHtml(message.username)}</div>
            <div class="timestamp">${formatTimestamp(message.timestamp)}</div>
        </div>
        <div class="message-text">
            ${escapeHtml(message.text)}
            <button class="react-button" onclick="showEmojiPicker(event, ${message.id})">😊</button>
        </div>
        <div class="reactions" id="reactions-${message.id}">
            ${renderReactions(message.reactions, message.id)}
        </div>
    `;
    
    return messageDiv;
}

function renderReactions(reactions, messageId) {
    if (!reactions || Object.keys(reactions).length === 0) {
        return '';
    }
    
    return Object.entries(reactions)
        .filter(([emoji, users]) => users.length > 0)
        .map(([emoji, users]) => {
            const isUserReacted = users.includes(currentUsername);
            const className = `reaction ${isUserReacted ? 'user-reacted' : ''}`;
            return `<span class="${className}" onclick="toggleReaction(${messageId}, '${emoji}')" title="${users.join(', ')}">${emoji} ${users.length}</span>`;
        })
        .join('');
}

function escapeHtml(text) {
    const div = document.createElement('div');
    div.textContent = text;
    return div.innerHTML;
}

function showEmojiPicker(event, messageId) {
    event.stopPropagation();
    currentMessageId = messageId;
    
    const rect = event.target.getBoundingClientRect();
    emojiPicker.style.left = rect.left + 'px';
    emojiPicker.style.top = (rect.top - emojiPicker.offsetHeight - 10) + 'px';
    emojiPicker.classList.add('active');
}

function hideEmojiPicker() {
    emojiPicker.classList.remove('active');
    currentMessageId = null;
}

function toggleReaction(messageId, emoji) {
    socket.emit('add_reaction', { messageId, emoji });
}

function scrollToBottom() {
    messagesContainer.scrollTop = messagesContainer.scrollHeight;
}

function addSystemMessage(text) {
    const systemDiv = document.createElement('div');
    systemDiv.className = 'system-message';
    systemDiv.textContent = text;
    messagesContainer.appendChild(systemDiv);
    scrollToBottom();
}

function updateUserList(users) {
    const count = users.length;
    userCount.textContent = `${count} user${count !== 1 ? 's' : ''} online`;
    onlineUsers.textContent = `Users online: ${users.join(', ')}`;
}

// Socket event listeners
socket.on('message_history', (messages) => {
    messagesContainer.innerHTML = '';
    messages.forEach(message => {
        const messageElement = createMessageElement(message);
        messagesContainer.appendChild(messageElement);
    });
    scrollToBottom();
});

socket.on('new_message', (message) => {
    const messageElement = createMessageElement(message);
    messagesContainer.appendChild(messageElement);
    scrollToBottom();
});

socket.on('reaction_update', (data) => {
    const { messageId, reactions } = data;
    const reactionsContainer = document.getElementById(`reactions-${messageId}`);
    if (reactionsContainer) {
        reactionsContainer.innerHTML = renderReactions(reactions, messageId);
    }
});

socket.on('user_joined', (username) => {
    addSystemMessage(`${username} joined the chat 👋`);
});

socket.on('user_left', (username) => {
    addSystemMessage(`${username} left the chat 👋`);
});

socket.on('user_list_update', (users) => {
    updateUserList(users);
});

// Enable/disable send button based on input
messageInput.addEventListener('input', () => {
    sendButton.disabled = !messageInput.value.trim();
});

// Initial state
sendButton.disabled = true;
