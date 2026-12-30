"use client";

import React from "react";
import { APIProvider, InfoWindow, Map } from "@vis.gl/react-google-maps";

import { useFetchCorridors } from "../../../hooks/use-corridors";
import { useFetchLocalities } from "../../../hooks/use-localities";
import { useFetchMicroPockets } from "../../../hooks/use-micro-pockets";
import { useFetchProjectById } from "../../../hooks/use-project";
import { COLORS } from "../../../theme/style-constants";
import { ISurroundingElement } from "../../../types/Project";
import { CategoryFilters } from "../map-filters/category-filters";
import { DriverFilters } from "../map-filters/driver-filters";
import { SurroundingFilters } from "../map-filters/surrounding-filters";
import { getMapPopupWidth, MapModalBody } from "../map-modal";
import { fetchTravelDurationElement } from "../map-utils";
import {
  MapViewContextProvider,
  useMapFiltersContext,
  useMapModal,
} from "../contexts/map-view-context";
import { IdsOrAll, ProjectMarkerInput } from "../types";

import {
  ActiveFocusCenterer,
  MapCenterer,
  MapFocusHandler,
  MapReady,
} from "./map-camera";
import { CorridorMarkers } from "./markers/corridor-markers";
import { LocalityMarkers } from "./markers/locality-markers";
import { MicroMarketDrivers } from "./markers/micro-market-drivers";
import { MicroPocketMarkers } from "./markers/micro-pocket-markers";
import { ProjectMarkers } from "./markers/project-markers";
import { DriverPolygons } from "./markers/driver-polygons";
import { RoadDrivers } from "./markers/road-drivers";
import { SimpleDrivers } from "./markers/simple-drivers";
import { SurroundingMarkers } from "./markers/surrounding-markers";
import { TransitDrivers } from "./markers/transit-drivers";

export interface MapViewGoogleProps {
  lvnzyProjectId?: string;
  drivers?: any[];
  projectId?: string;
  projects?: ProjectMarkerInput[];
  focusedProjectId?: string | null;
  fullSize?: boolean;
  surroundingElements?: ISurroundingElement[];
  /** Frame surroundingElements into view whenever they change (e.g. a brickchat "surroundings" chip) - off by default so detail views keep their own project-centred framing. */
  focusSurroundingElements?: boolean;
  projectsNearby?: {
    projectName: string;
    sqftCost: number;
    projectLocation: { lat: number; lng: number };
    projectType?: string;
  }[];
  /** Frame projectsNearby into view whenever they change (e.g. a brickchat "pricing" chip) - off by default for the same reason as focusSurroundingElements. */
  focusProjectsNearby?: boolean;
  /** Frame every driver into view whenever they change, capped at zoom 12 (see ActiveFocusCenterer) - for a user's own pick of places, e.g. a Brick360 pillar's place chips. Off by default: an unfiltered driver set shouldn't pull the camera off the projects. */
  focusDrivers?: boolean;
  projectSqftPricing?: number;
  /** "all" shows every locality, a list of ids shows just those, omitted shows none. */
  showLocalities?: IdsOrAll;
  onMapReady?: (map: google.maps.Map) => void;
  /** "all" (default) shows every corridor, a list of ids shows just those, an empty array shows none. */
  showCorridors?: IdsOrAll;
  /** "all" shows every micro-pocket, a list of ids shows just those, omitted/empty shows none. */
  showMicroPockets?: IdsOrAll;
  minMapZoom?: number;
  initialZoom?: number;
  categories?: string[];
  hideAllFilters?: boolean;
  highlightedHomeTypes?: string[];
  /** "roadmap" (default) or "hybrid" (satellite + labels) */
  mapTypeId?: "roadmap" | "hybrid";
  /** Colour roads by rush-hour traffic and show the level in their dialog - see road-traffic.ts. MapViewWrapper sets it; true only when no parent does. */
  showTrafficData?: boolean;
}

const API_KEY = process.env.NEXT_PUBLIC_GOOGLE_MAPS_API_KEY ?? "";
const MAP_ID = process.env.NEXT_PUBLIC_GOOGLE_MAPS_MAP_ID ?? "DEMO_MAP_ID";

// DEMO_MAP_ID uses raster rendering, which respects the styles array and
// supports AdvancedMarkerElement. A custom vector Map ID ignores JS styles —
// for production, configure styles in Google Cloud Console and swap back
// to your real Map ID.
const MAP_STYLES: google.maps.MapTypeStyle[] = [
  // ── Remove individual business POIs entirely (icon + label + geometry) ────
  // Restaurants, grocery stores, hospitals, pharmacies, shops, etc.
  // `elementType: "all"` removes the coloured pin icons as well as text labels.
  { featureType: "poi.business", elementType: "all", stylers: [{ visibility: "on" }] },
  { featureType: "poi.medical",  elementType: "all", stylers: [{ visibility: "off" }] },
  { featureType: "poi.attraction", elementType: "all", stylers: [{ visibility: "off" }] },
  { featureType: "poi.government", elementType: "all", stylers: [{ visibility: "off" }] },
  { featureType: "poi.place_of_worship", elementType: "all", stylers: [{ visibility: "off" }] },
  { featureType: "poi.sports_complex", elementType: "all", stylers: [{ visibility: "off" }] },
  // Schools are left as labels-only — the polygon outlines are removed but
  // the name still appears since we don't render school icons ourselves.
  { featureType: "poi.school", elementType: "all", stylers: [{ visibility: "off" }] },
  // ── Transit station base-map labels ───────────────────────────────────────
  // We render our own FaTrainSubway station markers; remove Google's defaults.
  { featureType: "transit.station", elementType: "all", stylers: [{ visibility: "off" }] },
  // ── Kept visible (intentional) ────────────────────────────────────────────
  // poi.park         → park polygons give useful green-area context
  // administrative   → neighbourhood, locality, city, region labels
  // road             → road names and geometry
  // water            → water body names
];

// ── Inner component (lives inside APIProvider so it can use vis.gl hooks) ─────
function MapViewGoogleInner({
  lvnzyProjectId,
  drivers,
  projects,
  focusedProjectId,
  surroundingElements,
  focusSurroundingElements,
  projectsNearby,
  focusProjectsNearby,
  focusDrivers,
  projectSqftPricing,
  showLocalities,
  onMapReady,
  showCorridors = "all",
  showMicroPockets,
  minMapZoom,
  initialZoom,
  categories,
  hideAllFilters,
  mapTypeId = "roadmap",
  highlightedHomeTypes,
  primaryProject,
  showTrafficData = true,
}: MapViewGoogleProps & { primaryProject?: any }) {
  const { isOpen, content: modalContent, position: modalPosition, openModal, closeModal } = useMapModal();

  // the map's width, read when a text popup renders (the modal opening
  // re-renders this) - see getMapPopupWidth
  const mapWrapperRef = React.useRef<HTMLDivElement>(null);
  const textPopupWidth = modalContent?.customBody
    ? undefined
    : getMapPopupWidth(mapWrapperRef.current?.clientWidth ?? Infinity);

  const {
    selectedCategory,
    setSelectedCategory,
    selectedDriverFilter,
    setSelectedDriverFilter,
    selectedSurroundingElementType,
    setSelectedSurroundingElementType,
    driverFilters,
    uniqueSurroundingElements,
    showCategorySelection,
    noCategoriesProvided,
    showDriverFilters,
    isDriverMatchingFilter,
  } = useMapFiltersContext();

  // normalize an omitted show* prop to [] (fetch nothing) rather than
  // letting it fall through to each hook's own "all" default, which only
  // exists for callers with no show* concept of their own (see
  // useFetchCorridors in use-corridors.ts).
  const { data: corridors } = useFetchCorridors(showCorridors ?? []);
  const { data: localities } = useFetchLocalities(showLocalities ?? []);
  const { data: microPockets } = useFetchMicroPockets(showMicroPockets ?? []);

  const showSurroundings =
    selectedCategory === "surroundings" ||
    (!drivers?.length && !!surroundingElements?.length);

  const showDriverLayers = selectedCategory !== "surroundings";

  return (
    <div
      style={{
        width: "100%",
        height: "100%",
        borderRadius: 8,
        border: `0.4px solid ${COLORS.borderColorMedium}`,
        position: "relative",
        display: "flex",
        flexDirection: "column",
        overflow: "hidden",
      }}
    >
      <CategoryFilters
        categories={categories}
        selectedCategory={selectedCategory}
        setSelectedCategory={setSelectedCategory}
        hideAllFilters={hideAllFilters}
        showCategorySelection={showCategorySelection}
        projectName={primaryProject?.info?.name}
        projectId={lvnzyProjectId}
      />
      <DriverFilters
        drivers={drivers}
        driverFilters={driverFilters}
        selectedDriverFilter={selectedDriverFilter}
        setSelectedDriverFilter={setSelectedDriverFilter}
        currentSelectedCategory={selectedCategory}
        noCategoriesProvided={noCategoriesProvided}
        categories={categories}
        hideAllFilters={hideAllFilters}
        showDriverFilters={showDriverFilters}
        projectName={primaryProject?.info?.name}
        projectId={lvnzyProjectId}
      />
      <SurroundingFilters
        surroundingElements={surroundingElements}
        uniqueSurroundingElements={uniqueSurroundingElements}
        selectedSurroundingElementType={selectedSurroundingElementType}
        setSelectedSurroundingElementType={setSelectedSurroundingElementType}
        currentSelectedCategory={selectedCategory}
        projectName={primaryProject?.info?.name}
        projectId={lvnzyProjectId}
      />

      <div ref={mapWrapperRef} style={{ flex: 1, position: "relative" }}>
        <Map
          mapId={MAP_ID}
          defaultCenter={{ lat: 12.969999, lng: 77.587841 }}
          defaultZoom={12}
          minZoom={minMapZoom ?? 11}
          maxZoom={19}
          gestureHandling="greedy"
          disableDefaultUI={false}
          mapTypeId={mapTypeId}
          fullscreenControl={false}
          streetViewControl={false}
          mapTypeControl={false}
          style={{ width: "100%", height: "100%" }}
        >
          <MapCenterer
            primaryProject={primaryProject}
            projects={projects}
            initialZoom={initialZoom}
          />
          <MapFocusHandler
            projects={projects}
            focusedProjectId={focusedProjectId}
            openModal={openModal}
          />
          <ActiveFocusCenterer
            localities={localities}
            corridors={corridors}
            microPockets={microPockets}
            drivers={drivers}
            focusDrivers={focusDrivers}
            surroundingElements={
              focusSurroundingElements ? surroundingElements : undefined
            }
            projectsNearby={focusProjectsNearby ? projectsNearby : undefined}
          />
          {onMapReady && <MapReady onMapReady={onMapReady} />}

          {/* ── Point markers ── */}
          <ProjectMarkers
            primaryProject={primaryProject}
            projects={projects}
            projectsNearby={projectsNearby}
            projectSqftPricing={projectSqftPricing}
            highlightedHomeTypes={highlightedHomeTypes}
            openModal={openModal}
          />

          {localities?.length ? (
            <LocalityMarkers localities={localities} openModal={openModal} />
          ) : null}

          {corridors?.length ? (
            <CorridorMarkers corridors={corridors} openModal={openModal} />
          ) : null}

          {microPockets?.length ? (
            <MicroPocketMarkers microPockets={microPockets} openModal={openModal} />
          ) : null}

          {showSurroundings && (
            <SurroundingMarkers
              surroundingElements={surroundingElements}
              selectedSurroundingElementType={selectedSurroundingElementType}
              openModal={openModal}
            />
          )}

          {/* ── Driver layers ── */}
          {showDriverLayers && drivers?.length && (
            <>
              <MicroMarketDrivers
                drivers={drivers}
                currentSelectedCategory={selectedCategory}
                noCategoriesProvided={noCategoriesProvided}
                isDriverMatchingFilter={isDriverMatchingFilter}
                openModal={openModal}
              />
              <TransitDrivers
                drivers={drivers}
                currentSelectedCategory={selectedCategory}
                noCategoriesProvided={noCategoriesProvided}
                isDriverMatchingFilter={isDriverMatchingFilter}
                openModal={openModal}
                fetchTravelDurationElement={fetchTravelDurationElement}
              />
              <RoadDrivers
                drivers={drivers}
                currentSelectedCategory={selectedCategory}
                noCategoriesProvided={noCategoriesProvided}
                isDriverMatchingFilter={isDriverMatchingFilter}
                openModal={openModal}
                fetchTravelDurationElement={fetchTravelDurationElement}
                showTrafficData={showTrafficData}
              />
              <SimpleDrivers
                drivers={drivers}
                currentSelectedCategory={selectedCategory}
                noCategoriesProvided={noCategoriesProvided}
                isDriverMatchingFilter={isDriverMatchingFilter}
                openModal={openModal}
                                fetchTravelDurationElement={fetchTravelDurationElement}

              />
              <DriverPolygons
                drivers={drivers}
                currentSelectedCategory={selectedCategory}
                noCategoriesProvided={noCategoriesProvided}
                isDriverMatchingFilter={isDriverMatchingFilter}
                openModal={openModal}
                selectedDriverFilter={selectedDriverFilter}
              />
            </>
          )}

          {isOpen && modalPosition && (
            <InfoWindow
              // remount when switching between card and text popups so the
              // className is applied fresh
              key={modalContent?.customBody ? "card" : "text"}
              position={modalPosition}
              onCloseClick={closeModal}
              onClose={closeModal}
              pixelOffset={[0, -10]}
              // card popups size to the card (see .map-card-popup in globals.css)
              // Text popups: a fixed width from the map's own size (narrower
              // on mobile) - the same width map-view-v2's popup gets. Set as
              // min/maxWidth, not a style width, so Google lays it out and
              // the content wraps instead of being clipped.
              minWidth={textPopupWidth}
              maxWidth={textPopupWidth}
              className={modalContent?.customBody ? "map-card-popup" : undefined}
              // no header row / close icon - clicking outside closes it (MapModalBody), same as map-view-v2
              headerDisabled
            >
              <MapModalBody content={modalContent} onClose={closeModal} />
            </InfoWindow>
          )}
        </Map>
      </div>
    </div>
  );
}

// ── Public export (adds APIProvider + context) ─────────────────────────────────
export function MapViewGoogle(props: MapViewGoogleProps) {
  const { data: primaryProject } = useFetchProjectById(props.projectId ?? "");

  return (
    <APIProvider apiKey={API_KEY} libraries={["marker"]}>
      <MapViewContextProvider
        drivers={props.drivers}
        categories={props.categories}
        hideAllFilters={props.hideAllFilters}
        surroundingElements={props.surroundingElements}
        primaryProject={primaryProject}
        projectsNearby={props.projectsNearby}
        projectSqftPricing={props.projectSqftPricing}
      >
        <MapViewGoogleInner {...props} primaryProject={primaryProject} />
      </MapViewContextProvider>
    </APIProvider>
  );
}

export default MapViewGoogle;
