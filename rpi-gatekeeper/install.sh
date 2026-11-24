#!/usr/bin/env bash
set -euo pipefail
if [[ $EUID -ne 0 ]]; then echo 'Use sudo bash install.sh'; exit 1; fi
apt-get update
apt-get install -y python3 python3-venv python3-pip python3-dev build-essential i2c-tools git ca-certificates
id gatekeeper >/dev/null 2>&1 || useradd --system --home /var/lib/gatekeeper --shell /usr/sbin/nologin gatekeeper
install -d -m 0750 -o gatekeeper -g gatekeeper /var/lib/gatekeeper
install -d -m 0755 /opt/gatekeeper-rpi
install -d -m 0750 -o root -g gatekeeper /etc/gatekeeper/certs
install -m 0644 src/controller.py /opt/gatekeeper-rpi/controller.py
python3 -m venv /opt/gatekeeper-rpi/venv
/opt/gatekeeper-rpi/venv/bin/pip install --disable-pip-version-check 'paho-mqtt>=2.1,<3'
if [[ ! -f /etc/gatekeeper/config.json ]]; then install -m 0640 -o root -g gatekeeper config/config.example.json /etc/gatekeeper/config.json; fi
install -m 0644 systemd/gatekeeper-rpi.service /etc/systemd/system/gatekeeper-rpi.service
systemctl daemon-reload
# Do not automatically activate until TLS credentials and device config are installed.
echo 'Installed. Edit /etc/gatekeeper/config.json and install certs, then: sudo systemctl enable --now gatekeeper-rpi'
echo 'SIMULATION is default; actual Sequent HAT Python API needs verification before setting relay_driver=sequent.'
