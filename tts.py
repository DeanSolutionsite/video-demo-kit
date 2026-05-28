"""TTS helper - 调用 edge-tts 生成语音"""
import asyncio
import sys
import edge_tts

async def tts(text, voice, rate, output):
    communicate = edge_tts.Communicate(text, voice, rate=rate)
    await communicate.save(output)

if __name__ == '__main__':
    text = sys.argv[1]
    voice = sys.argv[2] if len(sys.argv) > 2 else 'zh-CN-YunxiNeural'
    rate = sys.argv[3] if len(sys.argv) > 3 else '+0%'
    output = sys.argv[4] if len(sys.argv) > 4 else 'output.mp3'
    asyncio.run(tts(text, voice, rate, output))
