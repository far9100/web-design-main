#!/bin/sh
# 用無頭 Chrome 截一張 1920×1080 的圖，並印出網頁的 console 訊息：
#   sh reference/shot.sh 'index.html?phase=action' 輸出.png [等待的虛擬毫秒數]
url="$1"; case "$url" in http*|file*) ;; *) url="file:///$(pwd -W)/$1";; esac
"/c/Program Files/Google/Chrome/Application/chrome.exe" --headless=new --disable-gpu --hide-scrollbars \
  --force-device-scale-factor=1 --allow-file-access-from-files --window-size=1920,1080 --virtual-time-budget="${3:-3000}" \
  --enable-logging=stderr --v=0 --screenshot="$2" "$url" 2>&1 | grep -F 'CONSOLE' | sed 's/^.*CONSOLE:[0-9]*\] //'
