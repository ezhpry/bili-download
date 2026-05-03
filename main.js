import axios from "axios"
import fs from "fs"
import path from "path"
import { mergeVideoAndAudio } from "./tool.js"

const API = {
  view: "https://api.bilibili.com/x/web-interface/view",
  playurl: "https://api.bilibili.com/x/player/playurl",
}

const BILI_HEADERS = {
  Referer: "https://www.bilibili.com",
  "User-Agent": "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36",
}

// 1. 获取 video 信息
async function getVideoInfo(bvid) {
  const url = `${API.view}?bvid=${bvid}`
  const res = await axios.get(url)
  const json = res.data

  if (json.code !== 0) {
    throw new Error("view API error: " + json.message)
  }

  return json.data
}

// 2. 获取 video 的 playurl
async function getVideoPlayUrl(bvid, cid) {
  const url = new URL(API.playurl)
  url.searchParams.set("bvid", bvid)
  url.searchParams.set("cid", cid)
  url.searchParams.set("qn", "80") // 80=1080P
  url.searchParams.set("fnval", "4048") // DASH格式
  const res = await axios.get(url, {
    headers: BILI_HEADERS,
  })
  const json = res.data
  if (json.code !== 0) {
    throw new Error("playurl API error: " + json.message)
  }
  return json.data
}

async function downloadFile(url, dir, filename) {
  const fullPath = path.join(dir, filename)
  fs.mkdirSync(dir, { recursive: true })

  const response = await axios.get(url, {
    responseType: "stream",
    headers: BILI_HEADERS,
  })

  const writer = fs.createWriteStream(fullPath)
  response.data.pipe(writer)

  return new Promise((resolve, reject) => {
    writer.on("finish", () => resolve(fullPath))
    writer.on("error", (err) => {
      fs.unlink(fullPath, () => {}) // 清理残留文件
      reject(err)
    })
  })
}

function pickBest(streams) {
  return streams.sort((a, b) => b.id - a.id)[0]
}

async function downloadBiliVideo(bvid, outputDir = "./downloads") {
  // 1. 获取视频信息
  console.log("📡 正在获取视频信息...")
  const info = await getVideoInfo(bvid)
  console.log(`📺 标题: ${info.title}`)

  // 2. 获取播放地址
  console.log("🔗 正在获取播放地址...")
  const play = await getVideoPlayUrl(bvid, info.cid)

  // 3. 选取最佳画质和音质
  const video = pickBest(play.dash.video)
  const audio = pickBest(play.dash.audio)
  console.log(`🎬 视频流: ${video.codecs} (id=${video.id})`)
  console.log(`🎵 音频流: ${audio.codecs} (id=${audio.id})`)

  // 4. 并行下载视频和音频
  const safeName = info.title.replace(/[\\/:*?"<>|]/g, "").trim()
  console.log("⏳ 正在下载视频流和音频流...")
  const [videoPath, audioPath] = await Promise.all([
    downloadFile(video.baseUrl, outputDir, `${safeName}_video.m4s`),
    downloadFile(audio.baseUrl, outputDir, `${safeName}_audio.m4s`),
  ])
  console.log("✅ 下载完成")

  // 5. 合并
  const outputPath = path.join(outputDir, `${safeName}.mp4`)
  console.log("🔧 正在合并...")
  await mergeVideoAndAudio(videoPath, audioPath, outputPath)

  // 6. 清理临时文件
  fs.unlinkSync(videoPath)
  fs.unlinkSync(audioPath)

  console.log(`✨ 完成: ${outputPath}`)
  return outputPath
}

async function main() {
  const bvid = process.argv[2]
  if (!bvid) {
    console.log("用法: node main.js <BV号>")
    console.log("示例: node main.js BV1DKR3BJELr")
    process.exit(1)
  }
  try {
    await downloadBiliVideo(bvid)
  } catch (err) {
    console.error("❌ 下载失败:", err.message)
    process.exit(1)
  }
}

main()
