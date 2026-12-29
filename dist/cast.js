// Each silhouette follows the actual object edge in the calibrated room.
export const cast=[
 ['Marmalade',0xc57d3e,0xffddb1,'ginger tabby','The tag said to open me first.'],
 ['Soot',0x201d1d,0x383331,'solid black','You saw absolutely nothing.'],
 ['Flurry',0xf1e9dc,0xf9f4ee,'white longhair','That blanket was wearing me.'],
 ['Earl Grey',0x797574,0xb7afa8,'blue gray','One person’s trash is my apartment.'],
 ['Domino',0x211f22,0xf5e9d8,'tuxedo','I dressed up for this.'],
 ['Chai',0xd3ba99,0x452f2a,'siamese','It’s warmer on your feet.'],
 ['Nutmeg',0xdfba93,0xeddbc3,'calico','I just folded all of this.'],
 ['Tinsel',0xaba29a,0xece2d9,'silver tabby','The clean laundry needed more fur.'],
 ['Chestnut',0x946442,0xc5a07a,'brown tabby longhair','I fit. End of discussion.'],
 ['Cider',0xb57745,0xe6ba88,'abyssinian','That shelf was load-bearing.'],
 ['Pippin',0xca8744,0xeac393,'bengal','I’m the reason the tree leans.'],
 ['Ember',0x473328,0xc57a41,'tortoiseshell','Someone had to guard the ornaments.'],
 ['Mochi',0xe3d6c4,0x765643,'ragdoll','Keep the gift. I call the box.'],
 ['Peach',0xd59880,0xeebaa1,'sphynx','Your socks are now my socks.'],
 ['Biscuit',0xe5b882,0xf6d4a9,'cream','I was reading that.'],
 ['Juniper',0x80736b,0xf7ead7,'smoke and white longhair','I live here now. On your ankle.']
].map(([name,fur,accent,pattern,line],id)=>({id,name,fur,accent,pattern,line}));
export const spots=[
 // x,y = middle of the eyes. width, clockwise tilt, light, hint, visible boundary.
 [601,545,60,-9,.86,'A present just blinked. Check the bows below the tree.',[543,477,641,477,643,554,619,555,611,557,593,555,578,556,575,547,552,544]],
 [92,513,60,-12,.56,'The left cupboard door is open a whisker.',[75,485,106,484,106,537,78,541,73,531]],
 [1505,405,71,10,.83,'Find the softest spot between the green cushion and the cream throw.',[1448,348,1550,350,1545,376,1531,404,1524,406,1516,407,1508,414,1502,413,1493,418,1487,412,1473,408,1466,412]],
 [241,657,78,-7,.68,'Something in the wastebasket refuses to be recycled.',[180,570,300,570,300,674,281,677,274,663,266,655,260,668,245,668,236,661,224,664,218,676,189,673]],
 [1286,641,67,10,.45,'A pair of eyes is hiding under the sofa.',[1239,621,1264,629,1289,633,1315,643,1311,657,1303,664,1290,660,1261,653,1240,645]],
 [337,403,47,10,.59,'Look past the lantern on the snowy windowsill.',[319,349,361,344,370,369,357,377,354,384,357,397,352,402,346,414,338,419,331,421,330,401,325,392]],
 [1570,633,80,-9,.61,'Check the laundry in the basket on the far right.',[1515,557,1646,554,1641,600,1614,612,1601,616,1591,629,1573,645,1557,656,1543,665,1530,650,1528,630]],
 [229,481,61,7,.68,'The blanket basket beside the tree is occupied.',[174,409,288,410,280,483,265,485,254,488,246,483,222,484,207,490,180,497]],
 [1181,520,53,-12,.49,'Look in the little basket between the fire and the sofa.',[1140,459,1193,456,1191,530,1175,529,1159,533,1141,532]],
 [108,275,46,4,.46,'Something is hiding among the teapots up on the left.',[74,213,150,214,149,289,127,287,122,278,88,274,75,275]],
 [1010,235,49,6,.51,'Search the mantel garland, just below the wreath.',[975,177,1051,171,1046,241,1031,239,1027,243,1013,236,1004,243,990,239,980,248]],
 [447,332,47,-12,.54,'A pair of eyes is watching from the Christmas tree branches.',[413,293,430,293,436,302,453,293,473,290,478,335,466,345,456,344,445,352,441,348,430,359,419,354]],
 [95,754,89,8,.66,'Listen for a rustle inside the open cardboard box.',[22,711,129,685,135,738,150,756,127,769,100,762,85,766,76,757,63,753,46,762]],
 [1376,388,55,-8,.62,'Look just above the plaid cushion.',[1325,319,1433,314,1433,388,1406,395,1387,398,1360,391,1330,385]],
 [1559,220,55,-7,.51,'Look between the plant and the books on the right.',[1523,167,1539,164,1579,152,1579,212,1568,214,1568,222,1545,225,1543,231,1526,234]],
 [683,490,49,9,.56,'Who’s tucked behind the tall red plaid present?', [640,438,705,423,724,483,718,500,704,494,695,500,685,493,679,493,682,503,657,505,645,500]]
].map(([x,y,width,angle,light,clue,clip],i)=>({x,y,width,angle,light,clue,clip,i}));
export function placements(round){
 // Mix coats each round. Preserve the hiding place's joke and clue.
 const ids=Array.from({length:16},(_,i)=>i);
 if(round){let seed=round*74791;for(let i=15;i>0;i--){seed=(seed*16807)%2147483647;let j=seed%(i+1);[ids[i],ids[j]]=[ids[j],ids[i]]}}
 return spots.map((s,i)=>({...s,id:ids[i],line:cast[i].line}));
}
