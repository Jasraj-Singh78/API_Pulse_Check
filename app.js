const server = require("./src/server");

const PORT = 3000;

server.listen(PORT, () => {
    console.log(`PulseCheck server running at http://localhost:${PORT}`);
});