(function SplitTextPanel(thisObj) {

    function buildUI(thisObj) {
        var pal = (thisObj instanceof Panel) ? thisObj : new Window("palette", "Split Text", undefined, {resizeable:true});
        var res =
        "group { orientation:'column', alignment:['fill','fill'], alignChildren:['fill','top'], \
            preserve: Checkbox { text:'Preserve Original Layer', value:true }, \
            splitBtn: Button { text:'Split Text', preferredSize:[120,30] } \
        }";

        pal.grp = pal.add(res);

        pal.grp.splitBtn.onClick = function () {
            var comp = app.project.activeItem;
            if (!(comp instanceof CompItem)) {
                alert("Select a composition first.");
                return;
            }
            if (comp.selectedLayers.length !== 1) {
                alert("Select exactly one text layer.");
                return;
            }

            var orig = comp.selectedLayers[0];
            if (orig.matchName !== "ADBE Text Layer") {
                alert("Selected layer is not a text layer.");
                return;
            }

            app.beginUndoGroup("Split Text Into Words");

            var time = comp.time;
            var srcProp = orig.property("Source Text");
            var srcDoc = srcProp.value;
            var srcText = srcDoc.text;
            if (!srcText || srcText.length === 0) {
                app.endUndoGroup();
                return;
            }

            // Original transforms / switches
            var origPos = orig.property("Position").value;
            var origAnchor = orig.property("Anchor Point").value;
            var origScale = orig.property("Scale").value;
            var origOpacity = orig.property("Opacity").value;
            var origRotate = orig.property("Rotation") ? orig.property("Rotation").value : 0;
            var origParent = orig.parent;
            var orig3D = orig.threeDLayer;
            var origOrientation = orig3D ? orig.property("Orientation").value : null;
            var origXRot = orig3D ? orig.property("X Rotation").value : 0;
            var origYRot = orig3D ? orig.property("Y Rotation").value : 0;
            var origZRot = orig3D ? orig.property("Z Rotation").value : 0;
            var origLabel = orig.label;
            var origIn = orig.inPoint;
            var origOut = orig.outPoint;
            var origStretch = orig.stretch;
            var origMB = orig.motionBlur;
            var origFB = orig.frameBlendingType;
            var origBlend = orig.blendingMode;

            // Base top-left of full text (comp space)
            var fullRect = orig.sourceRectAtTime(time, false);
            var baseTLx = origPos[0] + fullRect.left;
            var baseTLy = origPos[1] + fullRect.top;
            var baseZ = orig3D ? origPos[2] : 0;

            // Line split (preserve explicit line breaks)
            var lines = srcText.split("\r");

            // Line height: use leading if set, otherwise fontSize*1.2
            var lineH = (srcDoc.leading && srcDoc.leading > 0) ? srcDoc.leading : Math.round(srcDoc.fontSize * 1.2);

            // For each line
            for (var li = 0; li < lines.length; li++) {
                var lineText = lines[li];

                // Tokenize while keeping spaces
                var parts = lineText.split(/(\s+)/);
                var cursorX = 0;

                for (var pi = 0; pi < parts.length; pi++) {
                    var token = parts[pi];
                    if (token === "") continue;

                    // Duplicate original layer
                    var dup = orig.duplicate();

                    // Set token text on duplicate
                    var dupDoc = dup.property("Source Text").value;
                    dupDoc.text = token;
                    // keep other style attributes by not changing them
                    dup.property("Source Text").setValue(dupDoc);

                    // Measure token rect (relative to layer anchor)
                    var r = dup.sourceRectAtTime(time, false);
                    var tokenWidth = r.width;
                    var tokenLeft = r.left;
                    var tokenTop = r.top;

                    if (/^\s+$/.test(token)) {
                        // It's a space token. remove duplicate and advance cursor.
                        cursorX += tokenWidth;
                        dup.remove();
                        continue;
                    }

                    // target top-left for this token in comp space
                    var targetTLx = baseTLx + cursorX;
                    var targetTLy = baseTLy + li * lineH;

                    // compute position to set so that dup's top-left aligns with target
                    var posX = targetTLx - tokenLeft;
                    var posY = targetTLy - tokenTop;

                    // preserve 3D / rotation / other transforms
                    if (orig3D) {
                        dup.threeDLayer = true;
                        dup.property("Position").setValue([posX, posY, baseZ]);
                        if (dup.property("Orientation")) dup.property("Orientation").setValue(origOrientation);
                        if (dup.property("X Rotation")) dup.property("X Rotation").setValue(origXRot);
                        if (dup.property("Y Rotation")) dup.property("Y Rotation").setValue(origYRot);
                        if (dup.property("Z Rotation")) dup.property("Z Rotation").setValue(origZRot);
                    } else {
                        dup.property("Position").setValue([posX, posY]);
                        if (dup.property("Rotation")) dup.property("Rotation").setValue(origRotate);
                    }

                    // preserve common transforms and switches
                    if (dup.property("Anchor Point")) dup.property("Anchor Point").setValue(origAnchor);
                    if (dup.property("Scale")) dup.property("Scale").setValue(origScale);
                    if (dup.property("Opacity")) dup.property("Opacity").setValue(origOpacity);
                    dup.parent = origParent;
                    dup.blendingMode = origBlend;
                    dup.motionBlur = origMB;
                    dup.frameBlendingType = origFB;
                    dup.label = origLabel;
                    dup.inPoint = origIn;
                    dup.outPoint = origOut;
                    dup.stretch = origStretch;

                    // advance cursor
                    cursorX += tokenWidth;
                }
            }

            // remove original if not preserving
            if (!pal.grp.preserve.value) {
                orig.remove();
            }

            app.endUndoGroup();
        };

        pal.layout.layout(true);
        return pal;
    }

    var myPal = buildUI(thisObj);
    if (myPal instanceof Window) {
        myPal.center();
        myPal.show();
    }

})(this);