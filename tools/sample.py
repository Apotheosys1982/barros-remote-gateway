"""Rebuild the entirely fictional, image-only acceptance fixture."""
from reportlab.pdfgen.canvas import Canvas
from reportlab.lib.utils import ImageReader
from PIL import Image,ImageDraw,ImageFont
from pathlib import Path
from reportlab import __file__ as loc
from io import BytesIO
pdf=Canvas('samples/example.pdf',pagesize=(612,792),invariant=1)
pdf.setTitle('Practice purchase order')
def font(pt,bold=False):
 return ImageFont.truetype(str(Path(loc).parent/'fonts'/('VeraBd.ttf' if bold else 'Vera.ttf')),pt)
for i in [1,2]:
 im=Image.new("RGB",(1224,1584),"white");d=ImageDraw.Draw(im)
 def text(y,s,n=40,b=False):d.text((105,y),s,font=font(n,b),fill="#10382c")
 text(110,"NORTH MILL",42,True)
 d.line((104,222,1116,222),fill="#10382c",width=4)
 text(295,"Purchase order" if i==1 else "Delivery notes",63,True)
 for j,line in enumerate((["Order ID: PO-4827","Customer: North Mill","SKU: AX-120","Quantity: 24","Unit price: 12.50"] if i==1 else ["Order ID: PO-4827","Receiving dock: WEST","Reference: 72618","Please keep the cartons dry."])):
  text(495+j*119,line,47)
 d.line((104,1320,1116,1320),fill="#10382c",width=3)
 text(1380,"Training document    /    Page "+str(i)+" of 2",30)
 pdf.drawImage(ImageReader(im),0,0,612,792);pdf.showPage()
pdf.save()
