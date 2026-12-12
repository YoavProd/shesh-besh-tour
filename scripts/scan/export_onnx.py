"""
Turn YOLOv5 weights (model.pt) into the ONNX file the app loads (public/models/board.onnx).

  git clone --depth 1 https://github.com/ultralytics/yolov5 && cd yolov5
  pip install -r requirements.txt ultralytics onnx
  python <this repo>/scripts/scan/export_onnx.py path/to/model.pt

The original weights were pickled on Windows, so the shim below lets them load on macOS and Linux. Run it from inside the yolov5 checkout.
"""
import pathlib, runpy, sys

pathlib.WindowsPath = pathlib.PosixPath
weights = sys.argv[1] if len(sys.argv) > 1 else 'model.pt'
sys.argv = ['export.py', '--weights', weights, '--include', 'onnx', '--imgsz', '640', '--opset', '12']
sys.path.insert(0, '.')
runpy.run_path('export.py', run_name='__main__')
