#!/bin/bash
# The owner types the Razorpay keys here. They go straight to the server's settings and are never shown or saved on this computer.
# Usage: bash deploy/wallet-keys.sh user@server       Turn the wallet off again: bash deploy/wallet-keys.sh user@server off
set -eu
save='set -e; cd /opt/askbycall; umask 077; new=$(mktemp .env.XXXXXX); trap "rm -f $new" EXIT; cat > "$new.in"; cut -d= -f1 "$new.in" > "$new.names"; awk -F= "NR==FNR{skip[\$1]=1;next} !(\$1 in skip)" "$new.names" .env > "$new"; cat "$new.in" >> "$new"; rm "$new.in" "$new.names"; cp -p .env .env.before; mv "$new" .env; docker compose up -d --wait web'
if [ "${2:-}" = off ]; then printf 'WALLET=\n' | ssh "$1" "$save"; echo "The wallet is off. AskByCall is free."; exit; fi
read -rp "Razorpay key ID (starts with rzp_test_ or rzp_live_): " id
read -rsp "Key secret (nothing is shown while you paste): " secret; echo
[[ "$id" =~ ^rzp_(test|live)_[A-Za-z0-9]+$ ]] || { echo "This is not a Razorpay key ID. Nothing was changed."; exit 1; }
[[ "$secret" =~ ^[A-Za-z0-9]{16,}$ ]] || { echo "This is not a key secret. Nothing was changed."; exit 1; }
answer=$(printf 'user = "%s:%s"\n' "$id" "$secret" | curl -s -o /dev/null -w '%{http_code}' -K - "https://api.razorpay.com/v1/orders?count=1") || true
[ "$answer" = 200 ] || { echo "Razorpay did not accept these keys (answer $answer). Nothing was changed."; exit 1; }
printf 'RAZORPAY_KEY_ID=%s\nRAZORPAY_KEY_SECRET=%s\nWALLET=on\n' "$id" "$secret" | ssh "$1" "$save"
echo "The wallet is on."
