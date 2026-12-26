# Menyusun dan menyimpan massing.gh. Dijalankan di Rhino (Python 3) dengan variabel ROOT terisi.
import os
import clr
import System
import System.Drawing
import Grasshopper
from Grasshopper.Kernel import GH_Document, GH_DocumentIO, GH_ParameterSide
from Grasshopper.Kernel.Special import GH_BooleanToggle, GH_Panel

clr.AddReference('RhinoCodePluginGH')
from RhinoCodePluginGH.Components import Python3Component

SOURCE = """import importlib, os, sys
if run:
    folder = os.path.abspath(os.path.join(os.path.dirname(json_path), '..', '..', 'gh'))
    if folder not in sys.path:
        sys.path.insert(0, folder)
    import objio, massing
    importlib.reload(objio)
    importlib.reload(massing)
    a = massing.run(json_path, out_path)
"""

document = GH_Document()
component = Python3Component.Create('massing', SOURCE)
component.CreateAttributes()
component.Attributes.Pivot = System.Drawing.PointF(420, 200)

names = ['json_path', 'out_path', 'run']
while component.Params.Input.Count:
    component.Params.UnregisterInputParameter(component.Params.Input[0])
for index, name in enumerate(names):
    param = component.CreateParameter(GH_ParameterSide.Input, index)
    param.Name = param.NickName = name
    component.Params.RegisterInputParam(param)
if component.Params.Output.Count == 0 or all(p.NickName != 'a' for p in component.Params.Output):
    param = component.CreateParameter(GH_ParameterSide.Output, component.Params.Output.Count)
    param.Name = param.NickName = 'a'
    component.Params.RegisterOutputParam(param)
component.VariableParameterMaintenance()
component.Params.OnParametersChanged()
document.AddObject(component, False)

values = [os.path.join(ROOT, 'public', 'data', 'massing.json'), os.path.join(ROOT, 'out', 'massing.obj')]
for index, text in enumerate(values):
    panel = GH_Panel()
    panel.CreateAttributes()
    panel.NickName = names[index]
    panel.UserText = text
    panel.Attributes.Pivot = System.Drawing.PointF(40, 80 + index * 100)
    document.AddObject(panel, False)
    component.Params.Input[index].AddSource(panel)

toggle = GH_BooleanToggle()
toggle.CreateAttributes()
toggle.NickName = 'run'
toggle.Value = True
toggle.Attributes.Pivot = System.Drawing.PointF(200, 300)
document.AddObject(toggle, False)
component.Params.Input[2].AddSource(toggle)

Grasshopper.Instances.DocumentServer.AddDocument(document)
canvas = Grasshopper.Instances.ActiveCanvas
if canvas is not None:
    canvas.Document = document
document.Enabled = True
document.NewSolution(True)

for output in component.Params.Output:
    print(output.NickName, [str(item) for item in output.VolatileData.AllData(True)])
for level in (Grasshopper.Kernel.GH_RuntimeMessageLevel.Error, Grasshopper.Kernel.GH_RuntimeMessageLevel.Warning):
    for message in component.RuntimeMessages(level):
        print('MSG', message)
print('saved', GH_DocumentIO(document).SaveQuiet(os.path.join(ROOT, 'gh', 'massing.gh')))
