# GateKeeper — Lab Commissioning Step 1 (Pi 5 + Mosquitto + First Minew G1)

**Target:** Lab Raspberry Pi 5 (4 GB RAM, 32 GB SSD, reported Debian Linux 13.8) on the `Tfactory` / `192.168.0.x` LAN.

**Goal:** Confirm the Pi 5 baseline, install an authenticated local Mosquitto MQTT broker, and capture real raw JSON payloads and timestamps from **one Minew G1 gateway** and **one BLE 5.0 token**.

---

## 1. Verify the Pi 5 baseline

Run on the Pi 5 (SSH or local terminal):

```bash
cat /etc/os-release
uname -a
df -h /
hostname -I
timedatectl status
```

Set the Montréal timezone if it is not already `America/Toronto`:

```bash
sudo timedatectl set-timezone America/Toronto
```

> **Why check `/etc/os-release`?** It confirms whether the image is Raspberry Pi OS (Debian 13) or plain Debian 13, and whether it is 64-bit (`aarch64`). That determines package availability for Raspberry Pi Connect (`rpi-connect-lite`) and GPIO tools (`gpiod`).

---

## 2. Reserve the Pi 5 IP on the lab router

Before configuring the Minew G1 gateways, assign a **DHCP reservation** on the lab router for the Pi 5's MAC address (e.g. `192.168.0.50`, or keep its current `192.168.0.x` lease). This prevents the broker IP from changing after a reboot.

---

## 3. Install and configure local Mosquitto (authenticated)

Install Mosquitto and its CLI tools:

```bash
sudo apt update
sudo apt install -y mosquitto mosquitto-clients
```

Create a dedicated MQTT credential for the lab G1 gateways (replace `<STRONG_PASSWORD>` with a password you choose):

```bash
sudo mosquitto_passwd -b -c /etc/mosquitto/passwd g1lab '<STRONG_PASSWORD>'
sudo chmod 640 /etc/mosquitto/passwd
sudo chown root:mosquitto /etc/mosquitto/passwd
```

Create `/etc/mosquitto/conf.d/gatekeeper-lab.conf`:

```bash
sudo tee /etc/mosquitto/conf.d/gatekeeper-lab.conf > /dev/null <<'EOF'
listener 1883 0.0.0.0
allow_anonymous false
password_file /etc/mosquitto/passwd
EOF
```

Enable and restart Mosquitto, then verify it is listening:

```bash
sudo systemctl enable --now mosquitto
sudo systemctl restart mosquitto
sudo systemctl status mosquitto --no-pager
ss -tlnp | grep 1883
```

> **Security note:** Plain TCP/1883 with username/password is for initial lab payload verification on the private `192.168.0.x` LAN only. Add TLS (TCP/8883) and per-gateway ACLs/credentials before field deployment.

---

## 4. Connect one Minew G1 gateway and capture a real payload

1. Open the web configuration UI of **one** Minew G1 gateway (recommended: the unit you plan to use as **C1 TEST ONLY** or **A1 OUTSIDE**).
2. In its MQTT settings:
   - **Broker / Host:** the Pi 5's reserved `192.168.0.x` IP
   - **Port:** `1883`
   - **Protocol / TLS:** Plain MQTT (no TLS) for this first lab test
   - **Username:** `g1lab`
   - **Password:** the `<STRONG_PASSWORD>` you created above
   - **Publish topic:** note the gateway's default or configured topic (e.g. `/gw/<G1_MAC>/status` or `/gw/<G1_MAC>/action`)
   - **NTP:** point to a valid NTP server (or the Pi once local NTP is enabled) so gateway timestamps are accurate.
3. Save/apply on the G1, then on the Pi 5 subscribe to all topics and bring **one BLE 5.0 token** near the gateway:

```bash
mosquitto_sub -h localhost -p 1883 -u g1lab -P '<STRONG_PASSWORD>' -t '#' -v -C 5
```

4. Capture and save:
   - The exact **topic name** published by the G1
   - **1–2 full raw JSON payloads** containing the BLE 5.0 token
   - The G1's **MAC address** and the token's **MAC address**

Once those raw messages are verified against `decoder-pc-resi.js` and the timestamp rules, expand to all three G1s (A1 OUTSIDE, B1 INSIDE, C1 TEST ONLY), then move on to PostgreSQL + the GateKeeper API, the USB RFID reader, and the TV display.
