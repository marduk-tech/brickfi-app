"use client";

import "leaflet/dist/leaflet.css";
import React from "react";

import {
  MapContainer,
  Marker,
  Polyline,
  Popup,
  TileLayer,
  useMap,
  ZoomControl,
} from "react-leaflet";

import { useFetchCorridors } from "../../hooks/use-corridors";
import { useFetchLocalities } from "../../hooks/use-localities";
import { useFetchMicroPockets } from "../../hooks/use-micro-pockets";
import { useFetchProjectById } from "../../hooks/use-project";
import { SurroundingElementLabels } from "../../libs/constants";
import { COLORS } from "../../theme/style-constants";
import { ISurroundingElement } from "../../types/Project";
import useStore from "../metro-mapper/store";
import {
  MapViewContextProvider,
  useMapFiltersContext,
  useMapIconsContext,
  useMapModal,
  useMapStyleContext,
} from "./contexts/map-view-context";
import { MapPolygons } from "./map-polygons";
import {
  fetchTravelDurationElement,
  processPrimaryProjectBounds,
} from "./map-utils";

// New imports for extracted components
import { MicroMarketDriversComponent } from "./map-drivers/micro-market-drivers";
import { RoadDriversComponent } from "./map-drivers/road-drivers";
import { SimpleDriversRenderer } from "./map-drivers/simple-drivers";
import { TransitDriversComponent } from "./map-drivers/transit-drivers";
import { CategoryFilters } from "./map-filters/category-filters";
import { DriverFilters } from "./map-filters/driver-filters";
import { SurroundingFilters } from "./map-filters/surrounding-filters";
import { CorridorMarkers } from "./map-markers/corridor-markers";
import { LocalityMarkers } from "./map-markers/locality-markers";
import { MicroPocketMarkers } from "./map-markers/micro-pocket-markers";
import {
  ProjectMarkers,
  ProjectsNearbyMarkers,
} from "./map-markers/project-markers";
import { SurroundingMarkers } from "./map-markers/surrounding-markers";
import { getMapPopupWidth, MapModalBody } from "./map-modal";
import { MapStyleControls } from "./map-style-switcher/map-style-controls";
import { MapStyleType } from "./map-style-switcher/map-style-dialog";
import { BoundsAwareDrivers } from "./map-utils/bounds-aware-drivers";
import {
  ActiveFocusCenterer,
  MapCenterHandler,
  MapFocusHandler,
  MapInstanceCapture,
  MapResizeHandler,
} from "./map-utils/map-handlers";
import { IdsOrAll, ProjectMarkerInput } from "./types";
import { processDriversToPolygons } from "./utils";
import { RentalLocalityAnchor } from "@/types/Rental";
import { RentalSurfaceLayer } from "./map-layers/rental-surface-layer";
import { RentalLocalityMarkers } from "./map-markers/rental-locality-markers";
import { RentalLegend } from "./map-utils/rental-legend";

export type { ProjectMarkerInput } from "./types";

// The map modal's Leaflet popup. Leaflet sizes a popup to its content
// (clamped to min/maxWidth), so text popups pin both to getMapPopupWidth -
// the same width map-view-google's InfoWindow gets. Card popups size to the
// card (see .map-card-popup in globals.scss).
const MapModalPopup = ({
  isCard,
  ...props
}: React.ComponentProps<typeof Popup> & { isCard: boolean }) => {
  const map = useMap();
  const width = isCard ? undefined : getMapPopupWidth(map.getSize().x);
  return (
    <Popup {...props} maxWidth={width ?? 320} minWidth={width} />
  );
};

// Utility function to get tile URL based on map style
const getTileUrl = (style: MapStyleType): string => {
  const jawgAccessToken = process.env.NEXT_PUBLIC_JAWG_ACCESS_TOKEN;

  switch (style) {
    case "street":
      return `https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png`;
    case "minimal":
    default:
      return `https://tile.jawg.io/9a737f1f-005e-423b-be7f-34aae5cf303f/{z}/{x}/{y}{r}.png?access-token=${jawgAccessToken}`;
  }
};

interface MapViewV2Props {
  lvnzyProjectId?: string;
  drivers?: any[];
  projectId?: string;
  projects?: ProjectMarkerInput[];
  focusedProjectId?: string | null;
  fullSize: boolean;
  surroundingElements?: ISurroundingElement[];
  projectsNearby?: {
    projectName: string;
    sqftCost: number;
    projectLocation: { lat: number; lng: number };
    projectType?: string;
  }[];
  projectSqftPricing?: number;
  /** "all" shows every locality, a list of ids shows just those, omitted shows none. */
  showLocalities?: IdsOrAll;
  onMapReady?: (map: any) => void;
  /** "all" (default) shows every corridor, a list of ids shows just those, an empty array shows none. */
  showCorridors?: IdsOrAll;
  /** "all" shows every micro-pocket, a list of ids shows just those, omitted/empty shows none. */
  showMicroPockets?: IdsOrAll;
  minMapZoom?: number;
  initialZoom?: number;
  categories?: string[];
  hideAllFilters?: boolean;
  highlightedHomeTypes?: string[];
  rentalLocalities?: RentalLocalityAnchor[];
  /** Colour roads by rush-hour traffic and show the level in their dialog - see road-traffic.ts. MapViewWrapper sets it; true only when no parent does. */
  showTrafficData?: boolean;
}

const MapViewV2Inner = ({
  drivers,
  lvnzyProjectId,
  projectId,
  projects,
  focusedProjectId,
  fullSize,
  surroundingElements,
  projectsNearby,
  projectSqftPricing,
  showLocalities,
  onMapReady,
  showCorridors = "all",
  showMicroPockets,
  minMapZoom,
  initialZoom,
  categories,
  hideAllFilters,
  primaryProject,
  highlightedHomeTypes,
  rentalLocalities,
  showTrafficData = true,
}: MapViewV2Props & { primaryProject?: any }) => {
  const showRentals = !!rentalLocalities?.length;
  // Use context hooks instead of local state
  const {
    isOpen: infoModalOpen,
    content: modalContent,
    position: modalPosition,
    openModal,
    closeModal,
  } = useMapModal();
  const {
    simpleDriverMarkerIcons,
    surroundingElementIcons,
    projectsNearbyIcons,
    currentProjectMarkerIcon,
    projectMarkerIcon,
    projectMarkerIconsByHomeType,
    transitStationIcon,
    roadIcon,
    refreshSurroundingElementIcons,
  } = useMapIconsContext();
  const {
    selectedDriverFilter,
    selectedCategory,
    selectedSurroundingElementType,
    driverFilters,
    uniqueSurroundingElements,
    showCategorySelection,
    noCategoriesProvided,
    showDriverFilters,
    setSelectedDriverFilter,
    setSelectedCategory,
    setSelectedSurroundingElementType,
    isDriverMatchingFilter,
  } = useMapFiltersContext();
  const { mapStyle, setMapStyle } = useMapStyleContext();

  // Keep only non-state related hooks - normalize an omitted show* prop to
  // [] (fetch nothing) rather than letting it fall through to each hook's
  // own "all" default, which only exists for callers with no show* concept
  // of their own (see useFetchCorridors in use-corridors.ts).
  const { data: corridors } = useFetchCorridors(showCorridors ?? []);
  const { data: microPockets } = useFetchMicroPockets(showMicroPockets ?? []);
  const { data: localities } = useFetchLocalities(showLocalities ?? []);
  const currentSelectedCategory = selectedCategory;

  // Primary project is now passed from the wrapper component via context

  // Trigger surrounding element icon generation when surroundingElements changes
  React.useEffect(() => {
    if (
      surroundingElements &&
      surroundingElements.length &&
      uniqueSurroundingElements.length
    ) {
      refreshSurroundingElementIcons(uniqueSurroundingElements);
    }
  }, [
    surroundingElements,
    uniqueSurroundingElements,
    refreshSurroundingElementIcons,
  ]);

  const highlightedDrivers = useStore(
    (state) => state.values["highlightDrivers"]
  );

  // Process primary project bounds using imported utility
  const primaryProjectBounds = processPrimaryProjectBounds(primaryProject);

  return (
    <div
      style={{
        width: "100%",
        height: "100%",
        overflowX: "hidden",
        overflowY: "hidden",
        borderRadius: 8,
        border: `0.4px solid ${COLORS.borderColorMedium}`,
        position: "relative",
        display: "flex",
        flexDirection: "column",
      }}
    >
      {/* Category Selection Filters */}
      <CategoryFilters
        categories={categories}
        selectedCategory={selectedCategory}
        setSelectedCategory={setSelectedCategory}
        hideAllFilters={hideAllFilters}
        showCategorySelection={showCategorySelection}
        projectName={primaryProject?.info?.name}
        projectId={lvnzyProjectId}
      />

      {/* Driver Filters */}
      <DriverFilters
        drivers={drivers}
        driverFilters={driverFilters}
        selectedDriverFilter={selectedDriverFilter}
        setSelectedDriverFilter={setSelectedDriverFilter}
        currentSelectedCategory={currentSelectedCategory}
        noCategoriesProvided={noCategoriesProvided}
        categories={categories}
        hideAllFilters={hideAllFilters}
        showDriverFilters={showDriverFilters}
        projectName={primaryProject?.info?.name}
        projectId={lvnzyProjectId}
      />

      {/* Surrounding Elements Filters */}
      <SurroundingFilters
        surroundingElements={surroundingElements}
        uniqueSurroundingElements={uniqueSurroundingElements}
        selectedSurroundingElementType={selectedSurroundingElementType}
        setSelectedSurroundingElementType={setSelectedSurroundingElementType}
        currentSelectedCategory={currentSelectedCategory}
        projectName={primaryProject?.info?.name}
        projectId={lvnzyProjectId}
      />

      {/* Map container */}
      <div
        style={{
          flex: 1,
          position: "relative",
        }}
      >
        {/* <MapStyleControls
          selectedStyle={mapStyle}
          onStyleChange={setMapStyle}
        /> */}
        <MapContainer
          key={`map-v2`}
          center={[12.969999, 77.587841]}
          minZoom={minMapZoom || 11}
          maxZoom={19}
          style={{
            height: "100%",
            width: "100%",
          }}
          zoom={12}
          zoomControl={false}
        >
          <ZoomControl position="bottomright" />
          <MapResizeHandler />
          <MapCenterHandler
            projectData={primaryProject}
            projects={projects}
            initialZoom={initialZoom}
            fitPoints={showRentals ? rentalLocalities : undefined}
          />
          {showRentals && <RentalSurfaceLayer anchors={rentalLocalities!} />}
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
          />
          {onMapReady && <MapInstanceCapture onMapReady={onMapReady} />}
          <TileLayer key={mapStyle} url={getTileUrl(mapStyle)} attribution="" />
          {/* Process and render polygon data */}
          {(() => {
            // Process primary project bounds
            const projectPolygons = processDriversToPolygons(
              primaryProjectBounds,
              false,
              selectedDriverFilter,
              isDriverMatchingFilter,
              selectedCategory
            );

            // Render all components
            return (
              <>
                {currentSelectedCategory !== "surroundings" && (
                  <MapPolygons polygons={projectPolygons} />
                )}

                <ProjectMarkers
                  primaryProject={primaryProject}
                  projects={projects}
                  currentProjectMarkerIcon={currentProjectMarkerIcon}
                  projectMarkerIcon={projectMarkerIcon}
                  projectMarkerIconsByHomeType={projectMarkerIconsByHomeType}
                  highlightedHomeTypes={highlightedHomeTypes}
                  setModalContent={openModal}
                  setInfoModalOpen={() => {}}
                />
                {localities?.length ? (
                  <LocalityMarkers
                    localities={localities}
                    setModalContent={openModal}
                    setInfoModalOpen={() => {}}
                  />
                ) : null}
                {/* {renderSurroundings()} */}
                {/* corridor pills sit on top of the rental dots, so skip them there */}
                {!showRentals && corridors?.length ? (
                  <CorridorMarkers
                    corridors={corridors}
                    setModalContent={openModal}
                    setInfoModalOpen={() => {}}
                  />
                ) : null}
                {microPockets?.length ? (
                  <MicroPocketMarkers
                    microPockets={microPockets}
                    setModalContent={openModal}
                    setInfoModalOpen={() => {}}
                  />
                ) : null}
                {currentSelectedCategory === "surroundings" ||
                (!drivers?.length && !!surroundingElements?.length) ? (
                  <SurroundingMarkers
                    surroundingElements={surroundingElements}
                    surroundingElementIcons={surroundingElementIcons}
                    selectedSurroundingElementType={
                      selectedSurroundingElementType
                    }
                    openModal={openModal}
                  />
                ) : null}
                <MicroMarketDriversComponent
                  drivers={drivers}
                  currentSelectedCategory={currentSelectedCategory}
                  noCategoriesProvided={noCategoriesProvided}
                  categories={categories}
                  setModalContent={openModal}
                  setInfoModalOpen={() => {}}
                  isDriverMatchingFilter={isDriverMatchingFilter}
                  fetchTravelDurationElement={fetchTravelDurationElement}
                />
                {showRentals && (
                  <RentalLocalityMarkers
                    anchors={rentalLocalities!}
                    openModal={openModal}
                  />
                )}
                {projectsNearby?.length && projectsNearbyIcons?.length ? (
                  <ProjectsNearbyMarkers
                    projectsNearby={projectsNearby}
                    projectsNearbyIcons={projectsNearbyIcons}
                    projectSqftPricing={projectSqftPricing}
                    primaryProject={primaryProject}
                    setModalContent={openModal}
                    setInfoModalOpen={() => {}}
                  />
                ) : null}
                {drivers && drivers.length ? (
                  <>
                    <BoundsAwareDrivers
                      renderRoadDrivers={(bounds) => (
                        <RoadDriversComponent
                          bounds={bounds}
                          drivers={drivers}
                          roadIcon={roadIcon}
                          currentSelectedCategory={currentSelectedCategory}
                          noCategoriesProvided={noCategoriesProvided}
                          categories={categories}
                          setModalContent={openModal}
                          setInfoModalOpen={() => {}}
                          isDriverMatchingFilter={isDriverMatchingFilter}
                          fetchTravelDurationElement={fetchTravelDurationElement}
                          showTrafficData={showTrafficData}
                        />
                      )}
                      renderTransitDrivers={(bounds) => (
                        <TransitDriversComponent
                          bounds={bounds}
                          drivers={drivers}
                          transitStationIcon={transitStationIcon}
                          currentSelectedCategory={currentSelectedCategory}
                          noCategoriesProvided={noCategoriesProvided}
                          categories={categories}
                          highlightedDrivers={highlightedDrivers}
                          setModalContent={openModal}
                          setInfoModalOpen={() => {}}
                          isDriverMatchingFilter={isDriverMatchingFilter}
                          fetchTravelDurationElement={
                            fetchTravelDurationElement
                          }
                        />
                      )}
                      renderSimpleDrivers={(bounds) => (
                        <SimpleDriversRenderer
                          bounds={bounds}
                          drivers={drivers}
                          simpleDriverMarkerIcons={simpleDriverMarkerIcons}
                          currentSelectedCategory={currentSelectedCategory}
                          noCategoriesProvided={noCategoriesProvided}
                          setModalContent={openModal}
                          setInfoModalOpen={() => {}}
                          isDriverMatchingFilter={isDriverMatchingFilter}
                          fetchTravelDurationElement={
                            fetchTravelDurationElement
                          }
                        />
                      )}
                    />
                    {currentSelectedCategory !== "surroundings" && (
                      <MapPolygons
                        polygons={processDriversToPolygons(
                          drivers || [],
                          true,
                          selectedDriverFilter,
                          isDriverMatchingFilter,
                          selectedCategory
                        )}
                      />
                    )}
                  </>
                ) : null}
              </>
            );
          })()}

          {infoModalOpen && modalPosition && (
            <MapModalPopup
              // className is a creation-time option - remount when switching
              // between card and text popups
              key={modalContent?.customBody ? "card" : "text"}
              isCard={!!modalContent?.customBody}
              position={[modalPosition.lat, modalPosition.lng]}
              // no close icon - clicking outside closes it (MapModalBody), same as map-view-google
              closeButton={false}
              // card popups size to the card (see .map-card-popup in globals.css)
              className={modalContent?.customBody ? "map-card-popup" : undefined}
              eventHandlers={{ remove: closeModal }}
            >
              <MapModalBody content={modalContent} onClose={closeModal} />
            </MapModalPopup>
          )}
        </MapContainer>
        {showRentals && <RentalLegend anchors={rentalLocalities!} />}
      </div>
    </div>
  );
};

// Main component wrapper with context provider
const MapViewV2 = (props: MapViewV2Props) => {
  // Fetch primary project data at the wrapper level
  const { data: primaryProject } = useFetchProjectById(props.projectId || "");

  return (
    <MapViewContextProvider
      drivers={props.drivers}
      categories={props.categories}
      hideAllFilters={props.hideAllFilters}
      surroundingElements={props.surroundingElements}
      primaryProject={primaryProject}
      projectsNearby={props.projectsNearby}
      projectSqftPricing={props.projectSqftPricing}
    >
      <MapViewV2Inner {...props} primaryProject={primaryProject} />
    </MapViewContextProvider>
  );
};

export default MapViewV2;
