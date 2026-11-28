#!/usr/bin/env bash
set -euo pipefail
ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
PLATFORM="${1:?Indica linux, win32 o darwin}"
ARCH="${2:-x64}"
SOURCE="$ROOT/.build/ffmpeg/ffmpeg-8.1.3"
OUT="$ROOT/build/vendor/media"
BUILD="$ROOT/.build/ffmpeg/build-$PLATFORM-$ARCH"
mkdir -p "$OUT" "$BUILD"
cd "$BUILD"
CONFIG=(--disable-everything --disable-autodetect --disable-gpl --disable-nonfree --disable-network --disable-doc --disable-debug --disable-x86asm --enable-small --enable-static --disable-shared --disable-programs --enable-ffmpeg --enable-ffprobe --enable-avcodec --enable-avformat --enable-avfilter --enable-swresample --disable-avdevice --disable-swscale --enable-protocol=file,pipe --enable-demuxer=mp3,flac,wav,mov,aac,ogg,aiff --enable-decoder=mp3,mp3float,flac,aac,alac,vorbis,opus,pcm_s16le,pcm_s16be,pcm_s24le,pcm_s24be,pcm_s32le,pcm_f32le,pcm_f64le,pcm_u8 --enable-parser=aac,mpegaudio,flac,opus,vorbis --enable-encoder=pcm_f32le --enable-muxer=pcm_f32le,null --enable-filter=abuffer,abuffersink,anull,aresample,aformat,atrim)
EXT=""
if [[ "$PLATFORM" == "win32" ]]; then
 CONFIG+=(--target-os=mingw32 --arch=x86_64 --cc=gcc --extra-ldflags="-static -static-libgcc")
 EXT=".exe"
fi
"$SOURCE/configure" "${CONFIG[@]}"
make -j "${JOBS:-4}" "ffmpeg$EXT" "ffprobe$EXT"
cp "ffmpeg$EXT" "ffprobe$EXT" "$OUT/"
cp "$SOURCE/COPYING.LGPLv2.1" "$OUT/COPYING.LGPLv2.1"
cp "$SOURCE/LICENSE.md" "$OUT/FFmpeg-LICENSE.md"
if [[ "$PLATFORM" == "win32" ]]; then
 mkdir -p "$OUT/toolchain-licenses"
 cp -R /mingw64/share/licenses/. "$OUT/toolchain-licenses/"
fi
printf 'FFmpeg 8.1.3, código sin modificar.\nFuente: https://ffmpeg.org/releases/ffmpeg-8.1.3.tar.xz\nSHA-256: 7138d28c96d9d3e3af4ee3d8cad72741f8ffb40da90c1112235dea3ecd3178a3\n\nconfigure ' > "$OUT/BUILD-CONFIGURATION.txt"
printf '%q ' "${CONFIG[@]}" >> "$OUT/BUILD-CONFIGURATION.txt"
printf '\n\n' >> "$OUT/BUILD-CONFIGURATION.txt"
"$OUT/ffmpeg$EXT" -version >> "$OUT/BUILD-CONFIGURATION.txt" 2>&1
printf '\nCompilado para %s / %s.\n' "$PLATFORM" "$ARCH" >> "$OUT/BUILD-CONFIGURATION.txt"
"$OUT/ffmpeg$EXT" -hide_banner -muxers 2>/dev/null | grep -q "f32le"
echo "Herramientas locales listas en $OUT"
