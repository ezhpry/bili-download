# bili-download

B站视频下载工具，支持 DASH 流下载、音视频合并、GIF 转换。


![Node.js](https://img.shields.io/badge/Node.js-339933?style=flat&logo=node.js&logoColor=white)
![FFmpeg](https://img.shields.io/badge/FFmpeg-007808?style=flat&logo=ffmpeg&logoColor=white)
![Axios](https://img.shields.io/badge/Axios-5A29E4?style=flat&logo=axios&logoColor=white)

## 开始

```bash
git clone https://github.com/ezhpry/bili-download.git
cd bili-download
npm install
```

需要安装 [FFmpeg](https://ffmpeg.org)。

> 无需 B站 Cookie，默认画质。

## 使用

```bash
# 下载视频
node main.js download BV1xx1xxxx1x

# 下载并转 GIF
node main.js download BV1xx1xxxx1x --gif

# 本地视频转 GIF
node main.js convert ./video.mp4 ./output.gif
```

## 清理

使用 `clear.bat` 清空 downloads 目录。
