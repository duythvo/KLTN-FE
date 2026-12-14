#!/bin/sh
# gửi một bước vào driver rồi chờ kết quả: ./run.sh steps/x.py
n=$(date +%s%N); cp "$1" queue/$n.py
while [ ! -f queue/$n.out ]; do sleep 1; done; cat queue/$n.out; rm -f queue/$n.out
