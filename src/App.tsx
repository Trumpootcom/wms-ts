import { useEffect, useState } from "react";
import ControlPanel from "./components/ControlPanel.tsx";
import PreviewPanel from "./components/PreviewPanel.tsx";
import BottomControlDeck from "./components/BottomControlDeck.tsx";
import { useSlicerState } from "./hooks/useSlicerState.ts";
import titlebarLeft from "./assets/trumpoot_titlebar_a.png";
import titlebarFill from "./assets/trumpoot_titlebar_b.png";
import { buildInfo } from "./buildInfo.ts";
import { theme } from "./theme.ts";
import { useIsMobile } from "./hooks/useIsMobile.ts";
import MobileLayout from "./components/mobile/MobileLayout.tsx";

const titlebarHeightPx = 40;
const titlebarLeftAspectRatio = 171 / 98;
const titlebarLeftWidthPx = titlebarHeightPx * titlebarLeftAspectRatio;

function App() {
  const slicer = useSlicerState();
  const [selectedImageControlId, setSelectedImageControlId] = useState("levels");
  const isMobile = useIsMobile();
  const [isSplashOpen, setIsSplashOpen] = useState(true);
  const [isHelpOpen, setIsHelpOpen] = useState(false);

  useEffect(() => {
    if (!isSplashOpen && !isHelpOpen) {
      return;
    }

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        if (isHelpOpen) {
          setIsHelpOpen(false);
        } else {
          setIsSplashOpen(false);
        }
      }
    };

    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [isHelpOpen, isSplashOpen]);

  return (
    <div
      style={{
        height: "100dvh",
        display: "grid",
        gridTemplateRows: "auto minmax(0, 1fr)",
        background: theme.app.background,
        color: theme.app.text,
        fontFamily: "Arial, sans-serif",
        overflow: "hidden",
      }}
    >
      <header
        style={{
          position: "relative",
          minHeight: `${titlebarHeightPx}px`,
          backgroundColor: theme.app.titlebarFallback,
          backgroundImage: `url(${titlebarFill})`,
          backgroundSize: "100% 100%",
          backgroundPosition: "center",
          backgroundRepeat: "no-repeat",
          color: theme.control.sliderTrackDark,
          padding: "0 14px",
          paddingLeft: `${titlebarLeftWidthPx + 14}px`,
          display: "flex",
          alignItems: "center",
          overflow: "hidden",
        }}
      >
        <button
          type="button"
          aria-label="Open WMS Tool Suite splash screen"
          onClick={() => setIsSplashOpen(true)}
          style={{
            position: "absolute",
            left: 0,
            top: 0,
            height: "100%",
            width: `${titlebarLeftWidthPx}px`,
            display: "block",
            border: 0,
            padding: 0,
            margin: 0,
            background: "transparent",
            cursor: "pointer",
            zIndex: 2,
          }}
        >
          <img
            src={titlebarLeft}
            alt=""
            aria-hidden="true"
            style={{
              height: "100%",
              width: "auto",
              display: "block",
            }}
          />
        </button>

        <h1
          style={{
            position: "relative",
            zIndex: 1,
            margin: 0,
            textShadow: `0 1px 2px ${theme.app.titlebarTextShadow}`,
          }}
        >
          WMS Tool Suite
        </h1>
        <button
          type="button"
          aria-label="Open hotkey help"
          title="Hotkeys and controls"
          onClick={() => setIsHelpOpen(true)}
          style={{
            marginLeft: "auto",
            width: "28px",
            height: "28px",
            display: "grid",
            placeItems: "center",
            borderRadius: "50%",
            border: "1px solid hsl(42 25% 82% / 75%)",
            background: "hsl(42 20% 15% / 55%)",
            color: "white",
            boxShadow: `0 1px 2px ${theme.app.titlebarTextShadow}`,
            fontSize: "17px",
            fontWeight: 800,
            cursor: "pointer",
          }}
        >
          ?
        </button>
      </header>

      {isSplashOpen ? (
        <div
          role="presentation"
          onMouseDown={() => setIsSplashOpen(false)}
          style={{
            position: "fixed",
            inset: 0,
            zIndex: 20,
            display: "grid",
            placeItems: "center",
            padding: "24px",
            background: "hsl(42 15% 5% / 48%)",
            boxSizing: "border-box",
          }}
        >
          <section
            role="dialog"
            aria-modal="true"
            aria-labelledby="splash-title"
            onMouseDown={(event) => event.stopPropagation()}
            style={{
              width: "min(520px, 100%)",
              borderRadius: "8px",
              overflow: "hidden",
              border: `1px solid ${theme.panel.border}`,
              background: theme.panel.background,
              color: theme.panel.text,
              boxShadow:
                "0 18px 42px hsl(42 20% 5% / 42%), " +
                theme.panel.horizontalInsetShadow,
            }}
          >
            <div
              style={{
                position: "relative",
                minHeight: `${titlebarHeightPx}px`,
                backgroundColor: theme.app.titlebarFallback,
                backgroundImage: `url(${titlebarFill})`,
                backgroundSize: "100% 100%",
                backgroundPosition: "center",
                backgroundRepeat: "no-repeat",
                paddingLeft: `${titlebarLeftWidthPx + 14}px`,
                paddingRight: "44px",
                display: "flex",
                alignItems: "center",
                color: theme.control.sliderTrackDark,
                boxSizing: "border-box",
              }}
            >
              <img
                src={titlebarLeft}
                alt=""
                aria-hidden="true"
                style={{
                  position: "absolute",
                  left: 0,
                  top: 0,
                  height: "100%",
                  width: "auto",
                  display: "block",
                }}
              />
              <h2
                id="splash-title"
                style={{
                  position: "relative",
                  zIndex: 1,
                  margin: 0,
                  fontSize: "22px",
                  lineHeight: 1.1,
                  textShadow: `0 1px 2px ${theme.app.titlebarTextShadow}`,
                }}
              >
                WMS Tool Suite
              </h2>
              <button
                type="button"
                aria-label="Close splash screen"
                onClick={() => setIsSplashOpen(false)}
                style={{
                  position: "absolute",
                  right: "8px",
                  top: "7px",
                  zIndex: 2,
                  width: "26px",
                  height: "26px",
                  borderRadius: "6px",
                  border: `1px solid ${theme.control.buttonBorder}`,
                  background:
                    `linear-gradient(${theme.control.buttonPrimaryTop}, ` +
                    `${theme.control.buttonPrimaryBottom})`,
                  boxShadow: theme.control.buttonInsetHighlight,
                  color: theme.control.buttonText,
                  fontWeight: 700,
                  cursor: "pointer",
                }}
              >
                x
              </button>
            </div>

            <div
              style={{
                display: "grid",
                gap: "12px",
                padding: "18px",
                boxShadow: theme.panel.bodyInsetShadow,
              }}
            >
              <div
                style={{
                  fontSize: "18px",
                  fontWeight: 700,
                  color: theme.control.sliderTrackDark,
                }}
              >
                Web Map Slicer
              </div>
              <div
                style={{
                  fontSize: "14px",
                  lineHeight: 1.45,
                  color: theme.panel.text,
                }}
              >
                A Trumpoot Tool Suite app for turning large maps into printable
                PDF slices.
              </div>
              <div
                style={{
                  display: "grid",
                  gridTemplateColumns: "auto 1fr",
                  gap: "5px 10px",
                  paddingTop: "4px",
                  color: theme.panel.mutedText,
                  fontSize: "13px",
                }}
              >
                <div>Version</div>
                <div>{buildInfo.version}</div>
                <div>Revision</div>
                <div>{buildInfo.revision}</div>
                <div>Built</div>
                <div>{buildInfo.builtAt}</div>
                <div>Site</div>
                <div>wms.trumpoot.com</div>
              </div>
            </div>
          </section>
        </div>
      ) : null}

      {isHelpOpen ? (
        <div
          role="presentation"
          onMouseDown={() => setIsHelpOpen(false)}
          style={{
            position: "fixed",
            inset: 0,
            zIndex: 30,
            display: "grid",
            placeItems: "center",
            padding: "24px",
            background: "hsl(42 15% 5% / 48%)",
            boxSizing: "border-box",
          }}
        >
          <section
            role="dialog"
            aria-modal="true"
            aria-labelledby="hotkey-help-title"
            onMouseDown={(event) => event.stopPropagation()}
            style={{
              width: "min(480px, 100%)",
              overflow: "hidden",
              border: `1px solid ${theme.panel.border}`,
              borderRadius: "8px",
              background: theme.panel.background,
              color: theme.panel.text,
              boxShadow: "0 18px 42px hsl(42 20% 5% / 42%)",
            }}
          >
            <header
              style={{
                minHeight: `${titlebarHeightPx}px`,
                display: "flex",
                alignItems: "center",
                padding: "0 8px 0 14px",
                backgroundColor: theme.app.titlebarFallback,
                backgroundImage: `url(${titlebarFill})`,
                backgroundSize: "100% 100%",
                color: "white",
              }}
            >
              <h2 id="hotkey-help-title" style={{ margin: 0, fontSize: "18px" }}>
                Hotkeys &amp; Controls
              </h2>
              <button
                type="button"
                aria-label="Close hotkey help"
                onClick={() => setIsHelpOpen(false)}
                style={{
                  marginLeft: "auto",
                  width: "26px",
                  height: "26px",
                  border: `1px solid ${theme.control.buttonBorder}`,
                  borderRadius: "6px",
                  background: `linear-gradient(${theme.control.buttonPrimaryTop}, ${theme.control.buttonPrimaryBottom})`,
                  color: theme.control.buttonText,
                  fontWeight: 700,
                  cursor: "pointer",
                }}
              >
                ×
              </button>
            </header>
            <div style={{ display: "grid", gap: "18px", padding: "20px" }}>
              {[
                {
                  title: "Image",
                  shortcuts: [
                    ["Scroll", "Zoom image (slow)"],
                    ["Shift + Scroll", "Zoom image (fast)"],
                    ["Click + Drag", "Pan image"],
                  ],
                },
                {
                  title: "Grid",
                  shortcuts: [
                    ["Alt + Scroll", "Resize grid"],
                    ["Alt + Click + Drag", "Pan grid"],
                  ],
                },
              ].map(({ title, shortcuts }) => (
                <section key={title}>
                  <h3 style={{ margin: "0 0 8px", fontSize: "14px" }}>{title}</h3>
                  <div
                    style={{
                      display: "grid",
                      gridTemplateColumns: "minmax(130px, auto) 1fr",
                      gap: "7px 16px",
                      alignItems: "center",
                      fontSize: "13px",
                    }}
                  >
                    {shortcuts.map(([shortcut, action]) => (
                      <div key={shortcut} style={{ display: "contents" }}>
                        <kbd
                          style={{
                            justifySelf: "start",
                            padding: "4px 7px",
                            border: `1px solid ${theme.panel.border}`,
                            borderRadius: "5px",
                            background: "hsl(42 25% 92%)",
                            boxShadow: "0 1px 1px hsl(42 20% 20% / 20%)",
                            fontFamily: "inherit",
                            fontWeight: 700,
                          }}
                        >
                          {shortcut}
                        </kbd>
                        <span>{action}</span>
                      </div>
                    ))}
                  </div>
                </section>
              ))}
              <div style={{ color: theme.panel.mutedText, fontSize: "12px" }}>
                Press Esc or click outside this dialog to close it.
              </div>
            </div>
          </section>
        </div>
      ) : null}

      {isMobile ? (
        <MobileLayout slicer={slicer} />
      ) : (
      <main
        style={{
          display: "grid",
          gridTemplateColumns: "356px minmax(0, 1fr)",
          gridTemplateRows: "minmax(0, 1fr)",
          gap: 0,
          height: "100%",
          minHeight: 0,
          minWidth: 0,
          overflow: "hidden",
          padding: 0,
          boxSizing: "border-box",
        }}
      >
        <div
          style={{
            display: "grid",
            gridTemplateRows: "minmax(0, 1fr) 310px",
            gap: "8px",
            minHeight: 0,
            minWidth: 0,
            boxSizing: "border-box",
            overflow: "hidden",
            padding: "8px",
          }}
        >
          <ControlPanel
            slicer={slicer}
            selectedImageControlId={selectedImageControlId}
            onSelectedImageControlChange={setSelectedImageControlId}
          />
          <BottomControlDeck
            touchPadOnly
            selectedControlId={selectedImageControlId}
            onSelectedControlChange={setSelectedImageControlId}
            hasImage={Boolean(slicer.imageUrl)}
            imageZoom={slicer.imageZoom}
            imageOffsetX={slicer.imageOffsetX}
            imageOffsetY={slicer.imageOffsetY}
            setImageZoom={slicer.setImageZoom}
            setImageOffsetX={slicer.setImageOffsetX}
            setImageOffsetY={slicer.setImageOffsetY}
            imageAdjustments={slicer.imageAdjustments}
            updateImageAdjustment={slicer.updateImageAdjustment}
            gridMode={slicer.gridMode}
            gridColor={slicer.gridColor}
            printedWidthIn={slicer.printedWidthIn}
            printedHeightIn={slicer.printedHeightIn}
            maintainAspectRatio={slicer.maintainAspectRatio}
            imageAspectRatio={slicer.imageAspectRatio}
            gridSizeIn={slicer.gridSizeIn}
            gridRotation={slicer.gridRotation}
            gridPerspectiveAngle={slicer.gridPerspectiveAngle}
            gridLineThickness={slicer.gridLineThickness}
            gridPhaseX={slicer.gridPhaseX}
            gridPhaseY={slicer.gridPhaseY}
            sliceSize={slicer.sliceSize}
            sliceOrientation={slicer.sliceOrientation}
            setGridMode={slicer.setGridMode}
            setGridColor={slicer.setGridColor}
            setGridSizeIn={slicer.setGridSizeIn}
            setGridRotation={slicer.setGridRotation}
            setGridPerspectiveAngle={slicer.setGridPerspectiveAngle}
            setGridLineThickness={slicer.setGridLineThickness}
            setGridPhaseX={slicer.setGridPhaseX}
            setGridPhaseY={slicer.setGridPhaseY}
            setPaperSize={slicer.setPaperSize}
          />
        </div>

        <PreviewPanel
          imageUrl={slicer.imageUrl}
          printedWidthIn={slicer.printedWidthIn}
          printedHeightIn={slicer.printedHeightIn}
          gridMode={slicer.gridMode}
          gridPerspectiveAngle={slicer.gridPerspectiveAngle}
          gridRotation={slicer.gridRotation}
          gridColor={slicer.gridColor}
          gridSizeIn={slicer.gridSizeIn}
          gridPhaseX={slicer.gridPhaseX}
          gridPhaseY={slicer.gridPhaseY}
          gridLineThickness={slicer.gridLineThickness}
          sliceSize={slicer.sliceSize}
          sliceOrientation={slicer.sliceOrientation}
          sliceEstimate={slicer.sliceEstimate}
          sourceSizeReport={slicer.sourceSizeReport}
          sourcePixelWidth={slicer.sourcePixelWidth}
          sourcePixelHeight={slicer.sourcePixelHeight}
          exportDpi={slicer.exportDpi}
          imageAdjustments={slicer.imageAdjustments}
          imageRotation={slicer.imageRotation}
          imageZoom={slicer.imageZoom}
          imageOffsetX={slicer.imageOffsetX}
          imageOffsetY={slicer.imageOffsetY}
          setImageZoom={slicer.setImageZoom}
          setImageOffsetX={slicer.setImageOffsetX}
          setImageOffsetY={slicer.setImageOffsetY}
          setGridSizeIn={slicer.setGridSizeIn}
          setGridPhaseX={slicer.setGridPhaseX}
          setGridPhaseY={slicer.setGridPhaseY}
          setPaperSize={slicer.setPaperSize}
        />
      </main>
      )}
    </div>
  );
}

export default App;
