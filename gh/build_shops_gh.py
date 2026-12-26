# Menyusun dan menyimpan shops.gh. Dijalankan di Rhino (Python 3) dengan variabel ROOT terisi.
import os
import clr
import System
import System.Drawing
import Grasshopper
from Grasshopper.Kernel import GH_Document, GH_DocumentIO, GH_ParameterSide, GH_RuntimeMessageLevel
from Grasshopper.Kernel.Special import GH_BooleanToggle, GH_NumberSlider

clr.AddReference('RhinoCodePluginGH')
from RhinoCodePluginGH.Components import Python3Component

# Folder dicari dari lokasi berkas .gh, jadi tidak ada path pribadi yang tersimpan.
SOURCE = """import importlib, os, sys
folder = os.path.dirname(ghenv.Component.OnPingDocument().FilePath)
if folder not in sys.path:
    sys.path.insert(0, folder)
import json, objio, shops
for module in (objio, shops):
    importlib.reload(module)
root = os.path.dirname(folder)
data = os.path.join(root, 'public', 'data', 'massing.json')
if tulis:
    print(shops.write(data, os.path.join(root, 'out', 'shops.obj'), kanopi, petak))
with open(data, encoding='utf-8') as handle:
    rows = [b for b in json.load(handle)['buildings'] if b.get('shop')]
a = [mesh for row in rows for mesh in shops.build(row, kanopi, petak).values()]
"""
PATH = os.path.join(ROOT, 'gh', 'shops.gh')

document = GH_Document()
document.FilePath = PATH
component = Python3Component.Create('toko', SOURCE)
component.CreateAttributes()
component.MarshOutputs = True  # tanpa ini daftar keluar sebagai satu benda dan pratinjau kosong
component.Attributes.Pivot = System.Drawing.PointF(460, 200)
while component.Params.Input.Count:
    component.Params.UnregisterInputParameter(component.Params.Input[0])
for index, name in enumerate(['kanopi', 'petak', 'tulis']):
    param = component.CreateParameter(GH_ParameterSide.Input, index)
    param.Name = param.NickName = name
    component.Params.RegisterInputParam(param)
if all(p.NickName != 'a' for p in component.Params.Output):
    param = component.CreateParameter(GH_ParameterSide.Output, component.Params.Output.Count)
    param.Name = param.NickName = 'a'
    component.Params.RegisterOutputParam(param)
component.VariableParameterMaintenance()
component.Params.OnParametersChanged()
document.AddObject(component, False)

sliders = (('kanopi (m)', 0.6, 2.0, 1.2), ('jarak tiang (m)', 2.0, 4.5, 3.0))
for index, (name, low, high, value) in enumerate(sliders):
    slider = GH_NumberSlider()
    slider.CreateAttributes()
    slider.NickName = name
    slider.Slider.DecimalPlaces = 2
    slider.Slider.Minimum = System.Decimal(low)
    slider.Slider.Maximum = System.Decimal(high)
    slider.SetSliderValue(System.Decimal(value))
    slider.Attributes.Pivot = System.Drawing.PointF(80, 100 + index * 50)
    document.AddObject(slider, False)
    component.Params.Input[index].AddSource(slider)

toggle = GH_BooleanToggle()
toggle.CreateAttributes()
toggle.NickName = 'tulis OBJ'
toggle.Value = True
toggle.Attributes.Pivot = System.Drawing.PointF(180, 220)
document.AddObject(toggle, False)
component.Params.Input[2].AddSource(toggle)

Grasshopper.Instances.DocumentServer.AddDocument(document)
canvas = Grasshopper.Instances.ActiveCanvas
if canvas is not None:
    canvas.Document = document
document.Enabled = True
document.NewSolution(True)

for output in component.Params.Output:
    data = list(output.VolatileData.AllData(True))
    print(output.NickName, len(data), sorted(set(type(item).__name__ for item in data)))
for level in (GH_RuntimeMessageLevel.Error, GH_RuntimeMessageLevel.Warning):
    for message in component.RuntimeMessages(level):
        print('MSG', message)
print('saved', GH_DocumentIO(document).SaveQuiet(PATH))
