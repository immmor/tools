#!/usr/bin/env python3
"""Call Draw Things HTTP API and save the first returned PNG."""

import argparse
import base64
import json
import urllib.error
import urllib.request
from pathlib import Path

DEFAULT_PORT = 7862
DEFAULT_MODEL = "z_image_turbo_1.0_q6p.ckpt"
# DEFAULT_MODEL = "realistic_vision_v5.1_f16.ckpt"
DEFAULT_PROMPT = "a latin beautiful girl on a wooden table, soft window light, photo"


def post(url, payload):
    req = urllib.request.Request(
        url,
        data=json.dumps(payload).encode("utf-8"),
        headers={"Content-Type": "application/json"},
    )
    try:
        with urllib.request.urlopen(req, timeout=3600) as response:
            return json.load(response)
    except urllib.error.HTTPError as e:
        detail = e.read().decode("utf-8", "replace")
        raise SystemExit(f"Draw Things HTTP {e.code}: {detail}")


def main():
    parser = argparse.ArgumentParser()
    parser.add_argument("prompt", nargs="?", default=DEFAULT_PROMPT)
    parser.add_argument("--model", default=DEFAULT_MODEL)
    parser.add_argument("--negative-prompt", default="blurry, low quality")
    parser.add_argument("--width", type=int, default=512)
    parser.add_argument("--height", type=int, default=512)
    parser.add_argument("--steps", type=int, default=20)
    parser.add_argument("--sampler", default="Euler a")
    parser.add_argument("--guidance-scale", type=float, default=7)
    parser.add_argument("--seed", type=int, default=-1)
    parser.add_argument("--batch-count", type=int, default=1)
    parser.add_argument("--output", default="//Users/mrok/Documents/Coding/Web/tools/apple.png")
    parser.add_argument("--port", type=int, default=DEFAULT_PORT)
    args = parser.parse_args()

    payload = {
        "model": args.model,
        "prompt": args.prompt,
        "negative_prompt": args.negative_prompt,
        "width": args.width,
        "height": args.height,
        "steps": args.steps,
        "sampler": args.sampler,
        "guidance_scale": args.guidance_scale,
        "seed": args.seed,
        "batch_count": args.batch_count,
    }
    result = post(f"http://127.0.0.1:{args.port}/sdapi/v1/txt2img", payload)
    images = result.get("images") or []
    if not images:
        raise SystemExit(f"Draw Things 没有返回图片：{result}")

    output = Path(args.output).expanduser()
    output.parent.mkdir(parents=True, exist_ok=True)
    output.write_bytes(base64.b64decode(images[0]))
    print(output.resolve())


if __name__ == "__main__":
    main()
