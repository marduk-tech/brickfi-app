"use client";

import React, { useEffect, useState } from "react";
import { AdvancedMarker, useMap } from "@vis.gl/react-google-maps";
import { COLORS } from "../../../../theme/style-constants";
import { MapModalContent, MapModalGeoPosition } from "../../map-modal";
import { MarkerIcon } from "../marker-icon";

const CORRIDOR_MAX_ZOOM = 13;
// corridor labels at 70% of the standard marker size (icon, text and width)
const CORRIDOR_MARKER_SCALE = 0.7;

interface CorridorMarkersProps {
  corridors?: any[];
  openModal: (content: MapModalContent, position?: MapModalGeoPosition) => void;
}

function useIsBelowCorridorZoom() {
  const map = useMap();
  const [isBelow, setIsBelow] = useState(true);

  useEffect(() => {
    if (!map) return;
    const update = () => setIsBelow((map.getZoom() ?? 0) < CORRIDOR_MAX_ZOOM);
    update();
    const listener = map.addListener("zoom_changed", update);
    return () => listener.remove();
  }, [map]);

  return isBelow;
}

function CorridorPolygons({ corridors, openModal }: CorridorMarkersProps) {
  const map = useMap();

  useEffect(() => {
    if (!map || !corridors?.length) return;
    const polys: google.maps.Polygon[] = [];

    for (const corridor of corridors) {
      if (!corridor.geoJson?.features?.[0]?.geometry?.coordinates) continue;
      const rawCoords: [number, number][] = corridor.geoJson.features[0].geometry.coordinates;
      const poly = new google.maps.Polygon({
        map,
        paths: rawCoords.map(([lng, lat]) => ({ lat, lng })),
        strokeColor: COLORS.textColorMedium,
        strokeWeight: 1,
        strokeOpacity: 1,
        fillColor: COLORS.textColorDark,
        fillOpacity: 0.1,
      });
      poly.addListener("click", (e: google.maps.PolyMouseEvent) =>
        openModal(
          {
            title: corridor.name,
            content: corridor.description ?? "",
            tags: [{ label: "Growth corridor", color: COLORS.textColorDark }],
          },
          e.latLng ? { lat: e.latLng.lat(), lng: e.latLng.lng() } : undefined,
        )
      );
      polys.push(poly);
    }

    return () => { polys.forEach((p) => p.setMap(null)); };
  }, [map, corridors, openModal]);

  return null;
}

export function CorridorMarkers({ corridors, openModal }: CorridorMarkersProps) {
  const isBelowCorridorZoom = useIsBelowCorridorZoom();

  if (!isBelowCorridorZoom) return null;

  return (
    <>
      <CorridorPolygons corridors={corridors} openModal={openModal} />
      {corridors?.map((c) => {
        if (!c.location?.lat || !c.location?.lng) return null;
        return (
          <AdvancedMarker
            key={`corr-${c._id}`}
            position={{ lat: c.location.lat, lng: c.location.lng }}
            zIndex={100}
            onClick={() =>
              openModal(
                {
                  title: c.name,
                  content: c.description ?? "",
                  tags: [{ label: "Growth corridor", color: COLORS.textColorDark }],
                },
                { lat: c.location.lat, lng: c.location.lng },
              )
            }
          >
            <MarkerIcon
              iconName="LuMilestone"
              iconSet="lu"
              label={c.name}
              iconBgColor={COLORS.bgColorDark}
              iconColor="white"
              borderColor={COLORS.bgColorDark}
              containerWidth={125}
              scale={CORRIDOR_MARKER_SCALE}
            />
          </AdvancedMarker>
        );
      })}
    </>
  );
}
