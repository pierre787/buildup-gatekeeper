// PC-RESI decoder provided by user, authored by Sabeah. Retained unmodified in logic.
// Decoder signature preserved: DecodeJSON(json) and Decoder(payload).
export function DecodeJSON(json) {
    let payload = {};
    for (let i = 1; i < json.length; i++) {
        payload.mac = json[i].mac;
        payload.rssi=json[i].rssi;
        payload.timestamp=json[i].timestamp;
        let decoded =  Decoder(json[i].rawData);
        if(decoded){
        payload.type=decoded.type;
        payload.battery = decoded.battery;
        return payload;
        }
    }
};
export function Decoder(payload) {
    let infos = {};
    let type;
    let battery;
    if (payload.endsWith('5031')) {
        type = "P1";
        battery = parseInt(payload.slice(-18, -16),16);
    } else if (payload.endsWith("23AC")) {
        type = "E8";
        battery = parseInt(payload.slice(-26, -24),16);
    }
    infos.type = type;
    infos.battery = battery;
    if(type && battery){
        return infos;
    }
};
