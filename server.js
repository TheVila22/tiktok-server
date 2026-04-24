const express = require('express');
const { WebcastPushConnection } = require('tiktok-live-connector');
const cors = require('cors');

const app = express();
app.use(cors());
app.use(express.json());

const activeConnections = {}; // username -> { connection, pendingEvents: [] }

app.get('/', (req, res) => {
    res.send("Servidor TikTok Live para Roblox funcionando correctamente 🟢");
});

app.post('/connect', (req, res) => {
    const { tiktokUsername } = req.body;
    if (!tiktokUsername) return res.status(400).json({ error: "Falta el nombre de usuario" });

    if (activeConnections[tiktokUsername]) {
        return res.json({ success: true, message: "Ya estás conectado" });
    }

    let tiktokLiveConnection = new WebcastPushConnection(tiktokUsername);

    activeConnections[tiktokUsername] = {
        connection: tiktokLiveConnection,
        pendingEvents: []
    };

    tiktokLiveConnection.connect().then(state => {
        console.log(`Conectado al directo de ${state.roomInfo.owner.display_id}`);
        res.json({ success: true, message: "Conectado al directo" });
    }).catch(err => {
        console.error('Failed to connect', err);
        delete activeConnections[tiktokUsername];
        res.status(500).json({ success: false, error: "No se pudo conectar. ¿El usuario está en directo?" });
    });

    tiktokLiveConnection.on('gift', data => {
        console.log(`Regalo recibido: ${data.giftName} de ${data.uniqueId}`);
        if (activeConnections[tiktokUsername]) {
            activeConnections[tiktokUsername].pendingEvents.push({
                type: "gift",
                user: data.uniqueId,
                giftName: data.giftName,
                giftId: data.giftId,
                amount: data.repeatCount,
                timestamp: Date.now()
            });
        }
    });
});

app.get('/poll', (req, res) => {
    const { tiktokUsername } = req.query;
    if (!tiktokUsername || !activeConnections[tiktokUsername]) {
        return res.json({ events: [] });
    }

    // Devolver eventos acumulados y vaciar la lista
    const events = [...activeConnections[tiktokUsername].pendingEvents];
    activeConnections[tiktokUsername].pendingEvents = [];
    
    res.json({ events });
});

app.post('/disconnect', (req, res) => {
    const { tiktokUsername } = req.body;
    if (activeConnections[tiktokUsername]) {
        activeConnections[tiktokUsername].connection.disconnect();
        delete activeConnections[tiktokUsername];
    }
    res.json({ success: true });
});

const PORT = process.env.PORT || 3000;
app.listen(PORT, () => {
    console.log(`TikTok to Roblox Bridge running on port ${PORT}`);
});
