# 本地拆層的環境（reference/local/card_local.py 用）

本機：RTX 4060 Laptop 8GB、RAM 16GB。裝在獨立的 conda 環境 `cardgen`，不動系統的 Python。

```powershell
conda create -y -n cardgen python=3.11
$py = "C:\Users\fartw\miniconda3\envs\cardgen\python.exe"
& $py -m pip install torch==2.5.1 torchvision==0.20.1 --index-url https://download.pytorch.org/whl/cu121
& $py -m pip install diffusers==0.32.2 transformers==4.46.3 accelerate==1.2.1 gguf==0.10.0 sentencepiece protobuf safetensors `
    huggingface_hub==0.27.1 opencv-python-headless timm einops scipy pillow kornia "numpy<2"
$env:SAM2_BUILD_CUDA = "0"; & $py -m pip install --no-deps "git+https://github.com/facebookresearch/sam2.git"
& $py -m pip install hydra-core iopath     # sam2 的相依套件（--no-deps 是為了不讓它換掉上面的 torch）
& $py reference/local/download_models.py
```

模型用 reference/local/download_models.py 下載到 `C:\Users\fartw\models\`（Windows 一般帳號不能建符號連結，所以不用 Hugging Face 預設的快取）：

| 模型 | 用途 | 大小 | 授權 |
|---|---|---|---|
| facebook/sam2.1-hiera-large | 框 → 精確遮罩 | 0.9GB | Apache-2.0 |
| microsoft/Florence-2-large | 英文描述 → 位置框 | 1.5GB | MIT |
| ZhengPeng7/BiRefNet | 角色摳圖 | 0.9GB | MIT |
| fashn-ai/LaMa（big-lama.pt） | 補小洞 | 0.2GB | Apache-2.0 |
| cagliostrolab/animagine-xl-4.0 | 動漫風 SDXL（擴大、補背景） | 約 7GB | openrail++ |
| xinsir/controlnet-union-sdxl-1.0（ProMax） | （目前沒用：和 SDXL 一起要約 9GB 記憶體） | 2.5GB | Apache-2.0 |
| madebyollin/sdxl-vae-fp16-fix | SDXL 的 VAE（fp16 不會出黑圖） | 0.3GB | MIT |
| black-forest-labs/FLUX.1-Fill-dev（選用，--engine flux） | 擴大、補背景，品質較好但慢 | 約 12GB（GGUF Q4） | FLUX.1-dev 非商業授權 |

Flux：Hugging Face 上的 FLUX.1-Fill-dev 要先登入、在模型頁按同意條款（要本人按），再在終端機執行
`& "C:\Users\fartw\miniconda3\envs\cardgen\Scripts\huggingface-cli.exe" login` 貼上自己的 token。
