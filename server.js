const express = require('express');
const http = require('http');
const socketIo = require('socket.io');
const path = require('path');

const app = express();
const server = http.createServer(app);
const io = socketIo(server);

// Serve static files from public directory
app.use(express.static(path.join(__dirname, 'public')));

// In-memory storage for messages and reactions
let messages = [];
let messageIdCounter = 1;
let connectedUsers = new Set();

// Socket.IO connection handling
io.on('connection', (socket) => {
    console.log('A user connected:', socket.id);
    
    // Send existing messages to newly connected user
    socket.emit('message_history', messages);
    
    // Handle user joining with username
    socket.on('join_room', (username) => {
        socket.username = username;
        connectedUsers.add(username);
        
        // Broadcast user joined
        socket.broadcast.emit('user_joined', username);
        
        // Send current user list
        io.emit('user_list_update', Array.from(connectedUsers));
    });
    
    // Handle new messages
    socket.on('new_message', (data) => {
        const message = {
            id: messageIdCounter++,
            username: socket.username || 'Anonymous',
            text: data.text,
            timestamp: new Date().toISOString(),
            reactions: {}
        };
        
        messages.push(message);
        
        // Keep only last 100 messages for memory management
        if (messages.length > 100) {
            messages = messages.slice(-100);
        }
        
        // Broadcast message to all users
        io.emit('new_message', message);
    });
    
    // Handle emoji reactions
    socket.on('add_reaction', (data) => {
        const { messageId, emoji } = data;
        const username = socket.username || 'Anonymous';
        
        // Find the message
        const message = messages.find(msg => msg.id === messageId);
        if (message) {
            // Initialize reactions object if needed
            if (!message.reactions[emoji]) {
                message.reactions[emoji] = [];
            }
            
            // Toggle reaction (add if not present, remove if present)
            const userIndex = message.reactions[emoji].indexOf(username);
            if (userIndex === -1) {
                message.reactions[emoji].push(username);
            } else {
                message.reactions[emoji].splice(userIndex, 1);
                // Remove emoji key if no reactions left
                if (message.reactions[emoji].length === 0) {
                    delete message.reactions[emoji];
                }
            }
            
            // Broadcast updated reactions
            io.emit('reaction_update', {
                messageId: messageId,
                reactions: message.reactions
            });
        }
    });
    
    // Handle user disconnect
    socket.on('disconnect', () => {
        console.log('User disconnected:', socket.id);
        if (socket.username) {
            connectedUsers.delete(socket.username);
            socket.broadcast.emit('user_left', socket.username);
            io.emit('user_list_update', Array.from(connectedUsers));
        }
    });
});

const PORT = process.env.PORT || 3000;
server.listen(PORT, () => {
    console.log(`🚀 Chat server running on http://localhost:${PORT}`);
});
