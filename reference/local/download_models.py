"""先把本地拆層要用的模型下載到 C:\\Users\\fartw\\models\\（card_local.py 從這裡讀）。只抓用得到的檔案。
Windows 一般帳號不能建符號連結，Hugging Face 預設的快取會失敗，所以每個模型直接下載到自己的資料夾（local_dir）。
  C:\\Users\\fartw\\miniconda3\\envs\\cardgen\\python.exe reference/local/download_models.py
"""
import os
from huggingface_hub import snapshot_download

MODELS = os.path.join(os.path.expanduser('~'), 'models')
WANT = {
    'cagliostrolab/animagine-xl-4.0': ['model_index.json', 'scheduler/*', 'tokenizer/*', 'tokenizer_2/*', 'text_encoder/*', 'text_encoder_2/*', 'unet/*', 'vae/*'],
    'xinsir/controlnet-union-sdxl-1.0': ['config_promax.json', 'diffusion_pytorch_model_promax.safetensors'],
    'madebyollin/sdxl-vae-fp16-fix': ['config.json', 'diffusion_pytorch_model.safetensors'],
    'microsoft/Florence-2-large': ['*.json', '*.py', '*.txt', 'model.safetensors'],
    'ZhengPeng7/BiRefNet': ['*.json', '*.py', 'model.safetensors'],
    'facebook/sam2.1-hiera-large': ['sam2.1_hiera_large.pt', '*.json'],
    'fashn-ai/LaMa': ['big-lama.pt'],
}
for repo, pats in WANT.items():
    d = os.path.join(MODELS, repo.replace('/', '--'))
    snapshot_download(repo, allow_patterns=pats, local_dir=d)
    print('ok', repo, '→', d, flush=True)
print('all downloaded')
