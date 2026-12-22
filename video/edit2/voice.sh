#!/bin/sh
# usage: voice.sh <python with soundfile>; cuts the take, then levels the voice
"$1" cut.py && ffmpeg -v error -y -i build/voice-raw.wav -af "equalizer=f=250:t=q:w=1:g=-1.5,equalizer=f=3500:t=q:w=1.2:g=1.5,acompressor=threshold=-24dB:ratio=2.5:attack=8:release=140:makeup=2,loudnorm=I=-16:TP=-1.5:LRA=9" -ar 48000 build/voice.wav
