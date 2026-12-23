import React, { useEffect, useState } from "react";
import { Marker, Polygon, useMap, useMapEvent } from "react-leaflet";
import { COLORS } from "../../../theme/style-constants";
import { MapModalContent, MapModalGeoPosition } from "../map-modal";
import { getIcon } from "../utils";
import DynamicReactIcon from "../../common/dynamic-react-icon";

const CORRIDOR_MAX_ZOOM = 12.5;
// corridor labels at 70% of the standard marker size (icon, text and width)
const CORRIDOR_MARKER_SCALE = 0.7;

interface CorridorMarkersProps {
  corridors?: any[];
  setModalContent: (content: MapModalContent, position?: MapModalGeoPosition) => void;
  setInfoModalOpen: (open: boolean) => void;
}

function useIsBelowCorridorZoom() {
  const map = useMap();
  const [isBelow, setIsBelow] = useState(map.getZoom() < CORRIDOR_MAX_ZOOM);

  useMapEvent("zoomend", () => {
    setIsBelow(map.getZoom() < CORRIDOR_MAX_ZOOM);
  });

  return isBelow;
}

export const CorridorMarkers = ({
  corridors,
  setModalContent,
  setInfoModalOpen,
}: CorridorMarkersProps) => {
  const [corridorsElements, setCorridorElements] =
    useState<React.ReactNode[]>();
  const isBelowCorridorZoom = useIsBelowCorridorZoom();

  useEffect(() => {
    if (!corridors) {
      return;
    }

    const renderCorridorElements = async () => {
      const elements = await Promise.all(
        corridors.map(async (c) => {
          const CorridorIcon = await getIcon(
            "LuMilestone",
            "lu",
            false,
            c.name,
            undefined,
            {
              iconColor: "white",
              borderColor: COLORS.bgColorDark,
              iconBgColor: COLORS.bgColorDark,
              containerWidth: 125,
              scale: CORRIDOR_MARKER_SCALE,
            }
          );

          function corridorClickHandler(position: MapModalGeoPosition) {
            setModalContent(
              {
                title: c.name,
                content: c.description || "",
                titleIcon: (
                  <DynamicReactIcon
                    iconName="LuMilestone"
                    iconSet="lu"
                    size={20}
                    color={COLORS.textColorDark}
                  />
                ),
                tags: [
                  {
                    label: "Growth corridor",
                    color: COLORS.textColorDark,
                  },
                ],
              },
              position,
            );
            setInfoModalOpen(true);
          }

          return (
            <>
              <Marker
                key={`corridor-${c._id}`}
                icon={CorridorIcon!}
                zIndexOffset={100}
                position={[c.location.lat, c.location.lng]}
                eventHandlers={{
                  click: () =>
                    corridorClickHandler({ lat: c.location.lat, lng: c.location.lng }),
                }}
              />
              {c.geoJson ? (
                <Polygon
                  key={`corr-${c.name.toLowerCase().replaceAll(" ", "-")}`}
                  positions={c.geoJson.features[0].geometry.coordinates.map(
                    ([lng, lat]: [number, number]) =>
                      [lat, lng] as [number, number]
                  )}
                  eventHandlers={{
                    click: (e) =>
                      corridorClickHandler({ lat: e.latlng.lat, lng: e.latlng.lng }),
                  }}
                  pathOptions={{
                    color: COLORS.textColorMedium,
                    weight: 1,
                    fillOpacity: 0.1,
                    fillColor: COLORS.textColorDark,
                  }}
                />
              ) : null}
            </>
          );
        })
      );

      setCorridorElements(elements);
    };

    renderCorridorElements();
  }, [corridors, setModalContent, setInfoModalOpen]);

  if (!corridors || !isBelowCorridorZoom) {
    return null;
  }

  return <>{corridorsElements || null}</>;
};
