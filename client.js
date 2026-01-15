// WebSocket Client for Multiplayer Bingo Game
class BingoGameClient {
    constructor() {
        this.socket = null;
        this.playerId = null;
        this.playerName = "Guest";
        this.playerAvatar = "👤";
        this.currentRoom = null;
        this.currentBoard = null;
        this.isAdmin = false;
        this.reconnectAttempts = 0;
        this.maxReconnectAttempts = 5;
        this.reconnectDelay = 3000;
        
        this.audio = {
            call: document.getElementById('callSound'),
            win: document.getElementById('winSound'),
            join: document.getElementById('joinSound')
        };
        
        this.init();
    }
    
    init() {
        this.loadPlayerData();
        this.setupEventListeners();
        this.connectWebSocket();
        this.updateLobbyStats();
    }
    
    loadPlayerData() {
        const savedName = localStorage.getItem('bingo_player_name');
        const savedAvatar = localStorage.getItem('bingo_player_avatar');
        
        if (savedName) {
            this.playerName = savedName;
            document.getElementById('playerName').value = savedName;
        }
        
        if (savedAvatar) {
            this.playerAvatar = savedAvatar;
            document.getElementById('playerAvatar').value = savedAvatar;
        }
    }
    
    savePlayerData() {
        this.playerName = document.getElementById('playerName').value || "Guest";
        this.playerAvatar = document.getElementById('playerAvatar').value;
        
        localStorage.setItem('bingo_player_name', this.playerName);
        localStorage.setItem('bingo_player_avatar', this.playerAvatar);
    }
    
    setupEventListeners() {
        // Player info auto-save
        document.getElementById('playerName').addEventListener('change', () => this.savePlayerData());
        document.getElementById('playerAvatar').addEventListener('change', () => this.savePlayerData());
        
        // Chat input
        document.getElementById('chatInput').addEventListener('keypress', (e) => {
            if (e.key === 'Enter' && !e.shiftKey) {
                e.preventDefault();
                this.sendChatMessage();
            }
        });
        
        // Handle window close
        window.addEventListener('beforeunload', () => {
            if (this.socket && this.socket.readyState === WebSocket.OPEN) {
                this.socket.close();
            }
        });
    }
    
    connectWebSocket() {
        const wsUrl = this.getWebSocketURL();
        console.log('Connecting to WebSocket:', wsUrl);
        
        this.socket = new WebSocket(wsUrl);
        
        this.socket.onopen = () => this.onSocketOpen();
        this.socket.onmessage = (event) => this.onSocketMessage(event);
        this.socket.onclose = () => this.onSocketClose();
        this.socket.onerror = (error) => this.onSocketError(error);
    }
    
    getWebSocketURL() {
        // For local development
        if (window.location.hostname === 'localhost' || window.location.hostname === '127.0.0.1') {
            return 'ws://localhost:8080/ws';
        }
        // For production (replace with your Deno Deploy URL)
        return 'wss://your-bingo-game.deno.dev/ws';
    }
    
    onSocketOpen() {
        console.log('WebSocket connected');
        this.updateConnectionStatus(true);
        this.reconnectAttempts = 0;
        
        // Send player info
        this.send({
            type: 'player_join',
            name: this.playerName,
            avatar: this.playerAvatar
        });
    }
    
    onSocketMessage(event) {
        try {
            const data = JSON.parse(event.data);
            console.log('Received:', data);
            this.handleMessage(data);
        } catch (error) {
            console.error('Error parsing message:', error);
        }
    }
    
    onSocketClose() {
        console.log('WebSocket disconnected');
        this.updateConnectionStatus(false);
        
        if (this.reconnectAttempts < this.maxReconnectAttempts) {
            this.reconnectAttempts++;
            const delay = this.reconnectDelay * this.reconnectAttempts;
            console.log(`Reconnecting in ${delay}ms... (attempt ${this.reconnectAttempts})`);
            
            setTimeout(() => {
                this.connectWebSocket();
            }, delay);
        }
    }
    
    onSocketError(error) {
        console.error('WebSocket error:', error);
    }
    
    updateConnectionStatus(connected) {
        const statusElement = document.getElementById('connectionStatus');
        if (connected) {
            statusElement.textContent = '✅ Connected to game server';
            statusElement.className = 'connection-status connected';
        } else {
            statusElement.textContent = '🔌 Disconnected. Reconnecting...';
            statusElement.className = 'connection-status disconnected';
        }
    }
    
    send(data) {
        if (this.socket && this.socket.readyState === WebSocket.OPEN) {
            this.socket.send(JSON.stringify(data));
        } else {
            console.error('WebSocket is not open');
        }
    }
    
    handleMessage(data) {
        switch (data.type) {
            case 'welcome':
                this.handleWelcome(data);
                break;
            case 'lobby_update':
                this.handleLobbyUpdate(data);
                break;
            case 'room_created':
                this.handleRoomCreated(data);
                break;
            case 'room_joined':
                this.handleRoomJoined(data);
                break;
            case 'room_update':
                this.handleRoomUpdate(data);
                break;
            case 'player_joined':
                this.handlePlayerJoined(data);
                break;
            case 'player_left':
                this.handlePlayerLeft(data);
                break;
            case 'game_started':
                this.handleGameStarted(data);
                break;
            case 'number_called':
                this.handleNumberCalled(data);
                break;
            case 'board_assigned':
                this.handleBoardAssigned(data);
                break;
            case 'board_updated':
                this.handleBoardUpdated(data);
                break;
            case 'player_won':
                this.handlePlayerWon(data);
                break;
            case 'chat_message':
                this.handleChatMessage(data);
                break;
            case 'admin_status':
                this.handleAdminStatus(data);
                break;
            case 'system_stats':
                this.handleSystemStats(data);
                break;
            case 'error':
                this.handleError(data);
                break;
        }
    }
    
    // Message Handlers
    handleWelcome(data) {
        this.playerId = data.playerId;
        console.log('Welcome! Player ID:', this.playerId);
    }
    
    handleLobbyUpdate(data) {
        this.updateLobbyStats(data.stats);
        this.updateRoomList(data.rooms || []);
    }
    
    handleRoomCreated(data) {
        this.currentRoom = data.room;
        this.showRoomScreen();
        this.updateRoomInfo(data.room);
        this.addSystemMessage('ክፍል ተፈጥሯል!');
    }
    
    handleRoomJoined(data) {
        this.currentRoom = data.room;
        this.showRoomScreen();
        this.updateRoomInfo(data.room);
        this.updatePlayersList(data.players || []);
        this.audio.join.play().catch(() => {});
        this.addSystemMessage(`ከተገናኙ: ${data.playerName}`);
    }
    
    handleRoomUpdate(data) {
        this.updateRoomInfo(data.room);
        if (data.players) {
            this.updatePlayersList(data.players);
        }
    }
    
    handlePlayerJoined(data) {
        this.addSystemMessage(`${data.playerName} ተገናኝቷል`);
        this.updatePlayersList(data.players || []);
        this.audio.join.play().catch(() => {});
    }
    
    handlePlayerLeft(data) {
        this.addSystemMessage(`${data.playerName} ተለይቷል`);
        this.updatePlayersList(data.players || []);
    }
    
    handleGameStarted(data) {
        this.addSystemMessage('ጨዋታው ተጀምሯል!');
        document.getElementById('startBtn').disabled = true;
        document.getElementById('startBtn').textContent = '▶ እየተጫወተ ነው';
    }
    
    handleNumberCalled(data) {
        this.updateCurrentNumber(data.number, data.display);
        this.addCalledNumber(data.display);
        this.audio.call.play().catch(() => {});
    }
    
    handleBoardAssigned(data) {
        this.currentBoard = data.board;
        this.renderPlayerBoard(data.board);
    }
    
    handleBoardUpdated(data) {
        this.updatePlayerBoard(data.playerId, data.board);
    }
    
    handlePlayerWon(data) {
        this.showWinnerNotification(data);
        this.audio.win.play().catch(() => {});
    }
    
    handleChatMessage(data) {
        this.addChatMessage(data);
    }
    
    handleAdminStatus(data) {
        this.isAdmin = data.isAdmin;
        if (this.isAdmin) {
            this.showAdminControls();
        }
    }
    
    handleSystemStats(data) {
        this.updateSystemStats(data);
    }
    
    handleError(data) {
        this.showError(data.message);
    }
    
    // UI Update Methods
    updateLobbyStats(stats = {}) {
        document.getElementById('onlinePlayers').textContent = stats.onlinePlayers || 0;
        document.getElementById('activeGames').textContent = stats.activeGames || 0;
        document.getElementById('totalWins').textContent = stats.totalWins || 0;
    }
    
    updateRoomList(rooms) {
        const roomList = document.getElementById('roomList');
        
        if (rooms.length === 0) {
            roomList.innerHTML = `
                <div class="empty-state amharic-text">
                    ክፍሎች አልተገኙም። የጨዋታ ክፍል ይፍጠሩ!
                </div>
            `;
            return;
        }
        
        roomList.innerHTML = rooms.map(room => `
            <div class="room-item" onclick="game.joinRoom('${room.id}')">
                <div class="room-name">${room.name}</div>
                <div class="room-meta">
                    <span>👥 ${room.playerCount}/90</span>
                    <span>🎮 ${room.gameType}</span>
                    <span>💰 ${room.stake} ብር</span>
                </div>
            </div>
        `).join('');
    }
    
    updateRoomInfo(room) {
        document.getElementById('roomTitle').textContent = room.name;
        document.getElementById('roomPlayers').textContent = `${room.playerCount}/90`;
        document.getElementById('boardType').value = room.gameType;
        document.getElementById('roomStake').value = room.stake;
        
        if (room.owner === this.playerId) {
            document.getElementById('startBtn').disabled = false;
            document.getElementById('resetBtn').disabled = false;
        } else {
            document.getElementById('startBtn').disabled = true;
            document.getElementById('resetBtn').disabled = true;
        }
    }
    
    updatePlayersList(players) {
        const playersList = document.getElementById('playersList');
        playersList.innerHTML = players.map(player => `
            <div class="player-item ${player.id === this.playerId ? 'me' : ''}">
                <div class="player-status status-${player.status || 'online'}"></div>
                <div class="player-avatar">${player.avatar}</div>
                <div class="player-info">
                    <div class="player-name">${player.name}</div>
                    <div class="player-score">የተሸነፈ: ${player.wins || 0}</div>
                </div>
            </div>
        `).join('');
    }
    
    updateCurrentNumber(number, display) {
        const element = document.getElementById('currentNumber');
        element.textContent = display || number;
        element.style.animation = 'none';
        setTimeout(() => {
            element.style.animation = 'pulse 2s infinite';
        }, 10);
    }
    
    addCalledNumber(number) {
        const container = document.getElementById('calledNumbers');
        const element = document.createElement('div');
        element.className = 'called-number-item';
        element.textContent = number;
        
        container.insertBefore(element, container.firstChild);
        
        // Keep only last 20 numbers
        while (container.children.length > 20) {
            container.removeChild(container.lastChild);
        }
    }
    
    renderPlayerBoard(board) {
        const boardsGrid = document.getElementById('playerBoards');
        const existingBoard = document.querySelector(`[data-player-id="${this.playerId}"]`);
        
        if (existingBoard) {
            existingBoard.remove();
        }
        
        const boardElement = this.createBoardElement(board, true);
        boardsGrid.insertBefore(boardElement, boardsGrid.firstChild);
    }
    
    updatePlayerBoard(playerId, board) {
        const boardsGrid = document.getElementById('playerBoards');
        const existingBoard = document.querySelector(`[data-player-id="${playerId}"]`);
        
        if (existingBoard) {
            existingBoard.remove();
        }
        
        const boardElement = this.createBoardElement(board, playerId === this.playerId);
        boardsGrid.appendChild(boardElement);
    }
    
    createBoardElement(board, isMe = false) {
        const element = document.createElement('div');
        element.className = `player-board ${isMe ? 'me' : ''}`;
        element.dataset.playerId = board.playerId;
        
        // Determine grid type based on game type
        const gameType = this.currentRoom?.gameType || '75ball';
        const gridClass = `board-grid-${gameType.replace('ball', '')}`;
        
        element.innerHTML = `
            <div class="player-header">
                <div class="player-avatar">${board.avatar}</div>
                <div class="player-info">
                    <div class="player-name">${board.playerName} ${isMe ? '(እርስዎ)' : ''}</div>
                    <div class="player-score">የተሸነፈ: ${board.wins || 0}</div>
                </div>
            </div>
            <div class="${gridClass}" id="board-${board.playerId}">
                ${this.generateBoardCells(board)}
            </div>
        `;
        
        if (isMe) {
            this.addBoardCellListeners(element, board);
        }
        
        return element;
    }
    
    generateBoardCells(board) {
        if (!board.cells || !Array.isArray(board.cells)) {
            return '<div class="empty-state">ቦርድ አልተፈጠረም</div>';
        }
        
        return board.cells.map((row, rowIndex) => 
            row.map((cell, colIndex) => {
                const isCenter = rowIndex === 2 && colIndex === 2 && 
                                 ['75ball', '50ball', 'pattern'].includes(this.currentRoom?.gameType);
                
                let className = 'board-cell';
                if (isCenter) className += ' free';
                if (cell.marked) className += ' marked';
                if (cell.winner) className += ' winner';
                
                return `
                    <div class="${className}" 
                         data-row="${rowIndex}" 
                         data-col="${colIndex}"
                         data-number="${cell.number || ''}">
                        ${isCenter ? '★' : (cell.number || '')}
                    </div>
                `;
            }).join('')
        ).join('');
    }
    
    addBoardCellListeners(boardElement, board) {
        const cells = boardElement.querySelectorAll('.board-cell:not(.free)');
        cells.forEach(cell => {
            cell.addEventListener('click', () => {
                const row = parseInt(cell.dataset.row);
                const col = parseInt(cell.dataset.col);
                const number = cell.dataset.number;
                
                if (number && !cell.classList.contains('marked')) {
                    this.send({
                        type: 'mark_number',
                        roomId: this.currentRoom.id,
                        number: parseInt(number),
                        position: { row, col }
                    });
                }
            });
        });
    }
    
    addChatMessage(data) {
        const container = document.getElementById('chatMessages');
        const messageElement = document.createElement('div');
        
        messageElement.className = `chat-message ${data.type || 'player'}`;
        messageElement.innerHTML = `
            <div class="message-sender">${data.sender}</div>
            <div class="message-text">${data.message}</div>
        `;
        
        container.appendChild(messageElement);
        container.scrollTop = container.scrollHeight;
        
        // Update message count
        const count = container.children.length;
        document.getElementById('chatCount').textContent = count;
    }
    
    addSystemMessage(message) {
        this.addChatMessage({
            type: 'system',
            sender: 'ስርዓት',
            message: message
        });
    }
    
    showWinnerNotification(data) {
        const modal = document.getElementById('winnerNotification');
        document.getElementById('winnerNameDisplay').textContent = data.winnerName;
        document.getElementById('winPatternDisplay').textContent = data.pattern;
        document.getElementById('winAmountDisplay').textContent = `${data.amount.toLocaleString()} ብር`;
        
        modal.classList.add('active');
        
        // Auto-close after 10 seconds
        setTimeout(() => {
            modal.classList.remove('active');
        }, 10000);
    }
    
    updateSystemStats(stats) {
        document.getElementById('totalRevenue').textContent = `${stats.totalRevenue || 0} ብር`;
        document.getElementById('totalPayout').textContent = `${stats.totalPayout || 0} ብር`;
        document.getElementById('currentBalance').textContent = `${stats.currentBalance || 0} ብር`;
        document.getElementById('connectedServers').textContent = stats.connectedServers || 1;
        document.getElementById('totalPlayersCount').textContent = stats.totalPlayers || 0;
        document.getElementById('activeGamesCount').textContent = stats.activeGames || 0;
        
        if (stats.uptime) {
            document.getElementById('serverUptime').textContent = this.formatUptime(stats.uptime);
        }
    }
    
    formatUptime(seconds) {
        const hours = Math.floor(seconds / 3600);
        const minutes = Math.floor((seconds % 3600) / 60);
        const secs = seconds % 60;
        return `${hours.toString().padStart(2, '0')}:${minutes.toString().padStart(2, '0')}:${secs.toString().padStart(2, '0')}`;
    }
    
    showError(message) {
        alert(`ስህተት: ${message}`);
    }
    
    // Screen Navigation
    showScreen(screenId) {
        document.querySelectorAll('.screen').forEach(screen => {
            screen.classList.remove('active');
        });
        document.getElementById(screenId).classList.add('active');
    }
    
    showLobbyScreen() {
        this.showScreen('lobbyScreen');
        this.currentRoom = null;
        this.currentBoard = null;
    }
    
    showRoomScreen() {
        this.showScreen('roomScreen');
    }
    
    showAdminPanel() {
        this.showScreen('adminScreen');
    }
    
    hideAdminPanel() {
        this.showLobbyScreen();
    }
    
    showAdminControls() {
        document.getElementById('adminLoginSection').style.display = 'none';
        document.getElementById('adminControls').style.display = 'block';
    }
    
    // Game Actions
    createNewRoom() {
        this.savePlayerData();
        
        const roomName = prompt('የጨዋታ ክፍል ስም ያስገቡ:', `ክፍል ${Date.now().toString().slice(-4)}`);
        if (!roomName) return;
        
        const gameType = '75ball';
        const stake = 25;
        
        this.send({
            type: 'create_room',
            name: roomName,
            gameType: gameType,
            stake: stake,
            maxPlayers: 90
        });
    }
    
    joinRoom(roomId) {
        this.savePlayerData();
        this.send({
            type: 'join_room',
            roomId: roomId
        });
    }
    
    joinRandomRoom() {
        this.savePlayerData();
        this.send({
            type: 'join_random_room'
        });
    }
    
    leaveRoom() {
        if (this.currentRoom) {
            this.send({
                type: 'leave_room',
                roomId: this.currentRoom.id
            });
        }
        this.showLobbyScreen();
    }
    
    startGame() {
        if (this.currentRoom && this.currentRoom.owner === this.playerId) {
            this.send({
                type: 'start_game',
                roomId: this.currentRoom.id
            });
        }
    }
    
    resetGame() {
        if (this.currentRoom && this.currentRoom.owner === this.playerId) {
            this.send({
                type: 'reset_game',
                roomId: this.currentRoom.id
            });
        }
    }
    
    sendChatMessage() {
        const input = document.getElementById('chatInput');
        const message = input.value.trim();
        
        if (message && this.currentRoom) {
            this.send({
                type: 'chat_message',
                roomId: this.currentRoom.id,
                message: message
            });
            input.value = '';
        }
    }
    
    adminLogin() {
        const password = document.getElementById('adminPassword').value;
        if (password === 'asse2123') {
            this.send({
                type: 'admin_login',
                password: password
            });
        } else {
            alert('የይለፍ ቃል የተሳሳተ ነው!');
        }
    }
    
    closeWinnerNotification() {
        document.getElementById('winnerNotification').classList.remove('active');
    }
}

// Initialize game
const game = new BingoGameClient();

// Global functions for HTML onclick handlers
window.joinRandomRoom = () => game.joinRandomRoom();
window.createNewRoom = () => game.createNewRoom();
window.joinRoom = (roomId) => game.joinRoom(roomId);
window.leaveRoom = () => game.leaveRoom();
window.startGame = () => game.startGame();
window.resetGame = () => game.resetGame();
window.sendChatMessage = () => game.sendChatMessage();
window.showAdminPanel = () => game.showAdminPanel();
window.hideAdminPanel = () => game.hideAdminPanel();
window.adminLogin = () => game.adminLogin();
window.closeWinnerNotification = () => game.closeWinnerNotification();
window.updateBoardType = () => {
    if (game.currentRoom && game.currentRoom.owner === game.playerId) {
        const gameType = document.getElementById('boardType').value;
        game.send({
            type: 'update_room',
            roomId: game.currentRoom.id,
            gameType: gameType
        });
    }
};
window.updateStake = () => {
    if (game.currentRoom && game.currentRoom.owner === game.playerId) {
        const stake = document.getElementById('roomStake').value;
        game.send({
            type: 'update_room',
            roomId: game.currentRoom.id,
            stake: parseInt(stake)
        });
    }
};

// Admin functions
window.pauseService = () => {
    if (game.isAdmin) {
        game.send({ type: 'pause_service' });
    }
};
window.resumeService = () => {
    if (game.isAdmin) {
        game.send({ type: 'resume_service' });
    }
};
window.broadcastMessage = () => {
    if (game.isAdmin) {
        const message = prompt('ማስታወቂያ ይጻፉ:');
        if (message) {
            game.send({
                type: 'broadcast_message',
                message: message
            });
        }
    }
};