"use client";

import { Button, Flex, Typography } from "antd";
import React from "react";
import { safeWindow } from "../../libs/browser-utils";
import { COLORS, FONT_SIZE } from "../../theme/style-constants";

interface SectionProps {
  id?: string;
  heading?: string | React.ReactNode;
  subHeading?: string | React.ReactNode;
  mainImgUrl?: string;
  bgImage?: string;
  mainImgAltText?: string;
  bgColor?: string;
  textColor?: string;
  verticalPadding?: number;
  marginTop?: number;
  fullHeight?: boolean;
  primaryImageSize?: string;
  mediaUrl?: string;
  mainImgAlign?: string;
  itemsAlignSectionLeft?: string;
  sectionMaxWidth?: string | number;
  btn?: {
    link?: string;
    txt: string;
    btnAction?: any;
  };
  imageContainerWidth?: number;
  centerSectionTextAlign?: string;
}
const styles = {
  h1: {
    lineHeight: "100%",
    textOverflow: "wrap",
    width: "100%",
    margin: 0,
    color: COLORS.textColorDark,
  },
  h2: {
    lineHeight: "120%",
    textOverflow: "wrap",
    marginTop: 16,
    width: "100%",
    margin: 0,
    fontWeight: 300,
    fontSize: FONT_SIZE.HEADING_2
  },
};

const SectionLeft: React.FC<{ sectionData: SectionProps; isMobile: boolean }> = ({
  sectionData,
  isMobile,
}) => {

  return (
    <Flex
      id={sectionData.id || `${Math.round(Math.random() * 1000)}`}
      vertical={isMobile}
      gap={isMobile ? 16 : 0}
      style={{
        width: "100%",
        backgroundColor: sectionData.bgColor || "white",
        backgroundImage: sectionData.bgImage
          ? `url('${sectionData.bgImage}')`
          : "none",
        backgroundSize: "cover",
        backgroundPosition: "center",
        padding: sectionData.verticalPadding
          ? `${sectionData.verticalPadding}px 0`
          : sectionData.fullHeight && !isMobile
          ? "40px 0"
          : "72px 0",
      }}
       justify="center"
    >
      <Flex
        vertical={isMobile}
        style={{
          width: "100%",
          maxWidth: sectionData.sectionMaxWidth || "100%",
        }}
       
      >
        <Flex
          vertical
          style={{
            width: isMobile
              ? "calc(100% - 32px)"
              : `calc(${sectionData.imageContainerWidth || 40}% - 64px)`,
            minHeight: isMobile
              ? "auto"
              : sectionData.fullHeight
              ? "100vh"
              : "auto",
            marginLeft: isMobile ? 16 : 64,
          }}
          align={
            isMobile
              ? "center"
              : sectionData.itemsAlignSectionLeft
              ? sectionData.itemsAlignSectionLeft
              : "flex-end"
          }
          justify="center"
        >
          {typeof sectionData.heading == "string" ? (
            <h2
              style={{
                ...styles.h1,
                fontSize: isMobile ? 40 : 54,
                color: sectionData.textColor || COLORS.textColorDark,
              }}
            >
              {sectionData.heading}
            </h2>
          ) : (
            <>{sectionData.heading}</>
          )}
          {sectionData.subHeading ? (
            typeof sectionData.subHeading == "string" ? (
              <Typography.Text
                style={{
                  ...styles.h2,
                  color: sectionData.textColor || COLORS.textColorDark,
                }}
              >
                {sectionData.subHeading}
              </Typography.Text>
            ) : (
              <>{sectionData.subHeading}</>
            )
          ) : null}
          {sectionData.btn && (
            <Button
              type="primary"
              onClick={() => {
                if (sectionData.btn?.btnAction) {
                  sectionData.btn?.btnAction();
                } else {
                  safeWindow.location.href = sectionData.btn!.link!;
                }
              }}
              style={{
                alignSelf: "flex-start",
                marginTop: 16,
                marginBottom: isMobile ? 32: 0,
                fontSize: FONT_SIZE.HEADING_2,
              }}
            >
              {sectionData.btn.txt}
            </Button>
          )}
        </Flex>

        <Flex
          style={{
            width: isMobile
              ? "calc(100% - 16px)"
              : `calc(${
                  100 - (sectionData.imageContainerWidth || 40)
                }% - 64px)`,
            minHeight: isMobile
              ? "auto"
              : sectionData.fullHeight
              ? "100vh"
              : "auto",
              marginTop: isMobile ? 32: 0,
            padding: isMobile ? "0 8px" : "0 32px",
          }}
          align="center"
          justify="center"
        >
          {sectionData.mainImgUrl ? (
            <img
              loading="lazy"
              decoding="async"
              src={sectionData.mainImgUrl}
              alt={sectionData.mainImgAltText || ""}
              style={{
                width: sectionData.primaryImageSize
                  ? sectionData.primaryImageSize
                  : "100%",
                maxWidth: 1000,
              }}
            />
          ) : sectionData.mediaUrl ? (
            <video
              preload="none"
              autoPlay
              muted
              loop
              height={isMobile ? 500 : 625}
              style={{ margin: "auto" }}
            >
              <source src={sectionData.mediaUrl} type="video/mp4" />
              Your browser does not support the video tag.
            </video>
          ) : null}
        </Flex>
      </Flex>
    </Flex>
  );
};

const SectionRight: React.FC<{ sectionData: SectionProps; isMobile: boolean }> = ({
  sectionData,
  isMobile,
}) => {

  return (
    <Flex
      gap={isMobile ? 16 : 0}
      style={{
        width: "100%",
        backgroundColor: sectionData.bgColor || "white",
        padding: sectionData.verticalPadding
          ? `${sectionData.verticalPadding}px 0`
          : sectionData.fullHeight
          ? 0
          : "72px 0",
      }}
      justify="center"
    >
      <Flex
        vertical={isMobile}
        style={{
          maxWidth: sectionData.sectionMaxWidth || "100%"
        }}
      >
        <Flex
          style={{
            width: isMobile
              ? "calc(100% - 32px)"
              : `calc(${sectionData.imageContainerWidth || 40}% - 64px)`,
            minHeight: isMobile
              ? "auto"
              : sectionData.fullHeight
              ? "100vh"
              : "auto",
            padding: isMobile ? "0 16px" : "0 2px",
          }}
          align="center"
          justify={sectionData.mainImgAlign || isMobile ? "center" : "flex-end"}
        >
          {sectionData.mainImgUrl ? (
            <img
              loading="lazy"
              decoding="async"
              src={sectionData.mainImgUrl}
              alt={sectionData.mainImgAltText || ""}
              style={{
                width: sectionData.primaryImageSize || "100%",
                maxWidth: 1000,
              }}
            />
          ) : sectionData.mediaUrl ? (
            <video
              preload="none"
              autoPlay
              muted
              loop
              height={isMobile ? 500 : 700}
              style={{ margin: "auto" }}
            >
              <source src={sectionData.mediaUrl} type="video/mp4" />
              Your browser does not support the video tag.
            </video>
          ) : null}
        </Flex>
        <Flex
          vertical
          style={{
            width: isMobile
              ? "calc(100% - 32px)"
              : `calc(${
                  100 - (sectionData.imageContainerWidth || 40)
                }% - 64px)`,
            minHeight: isMobile
              ? "auto"
              : sectionData.fullHeight
              ? "100vh"
              : "auto",
            marginLeft: isMobile ? 16 : 40,
            marginTop: isMobile ? 32 : 0,
          }}
          align={isMobile ? "center" : "flex-start"}
          justify="center"
          gap={16}
        >
          {typeof sectionData.heading == "string" ? (
            <h2
              style={{
                ...styles.h1,
                fontSize: isMobile ? 42 : 48,
                color: sectionData.textColor || COLORS.textColorDark,
              }}
            >
              {sectionData.heading}
            </h2>
          ) : (
            <>{sectionData.heading}</>
          )}

          {sectionData.subHeading ? (
            typeof sectionData.subHeading == "string" ? (
              <Typography.Text
                style={{
                  ...styles.h2,
                  fontSize: isMobile ? 20 : 24,
                  color: sectionData.textColor || COLORS.textColorDark,
                  maxWidth: 600,
                  alignSelf: "flex-start",
                }}
              >
                {sectionData.subHeading}
              </Typography.Text>
            ) : (
              <div style={{ maxWidth: 600, alignSelf: "flex-start" }}>
                {sectionData.subHeading}
              </div>
            )
          ) : null}
          {sectionData.btn && (
            <Button
              type="primary"
              onClick={() => {
                if (sectionData.btn?.btnAction) {
                  sectionData.btn?.btnAction();
                } else {
                  safeWindow.location.href = sectionData.btn!.link!;
                }
              }}
              style={{
                alignSelf: "flex-start",
                marginTop: 16,
                fontSize: FONT_SIZE.HEADING_2,
              }}
            >
              {sectionData.btn.txt}
            </Button>
          )}
        </Flex>
      </Flex>
    </Flex>
  );
};
const SectionCenter: React.FC<{ sectionData: SectionProps; isMobile: boolean }> = ({
  sectionData,
  isMobile,
}) => {
  if (!sectionData) {
    return null;
  }

  return (
    <Flex
      id={sectionData.id || `${Math.round(Math.random() * 1000)}`}
      vertical
      style={{
        width: sectionData.sectionMaxWidth || "100%",
        backgroundColor: sectionData.bgColor || "white",
        minHeight: "auto",
        margin: "auto",
        marginTop: sectionData.marginTop || "initial",
        padding: sectionData.verticalPadding
          ? `${sectionData.verticalPadding}px 0`
          : "72px 0",
      }}
      gap={16}
    >
      <Flex
        vertical
        style={{
          width: isMobile ? "calc(100% - 32px)" : "100%",
          textAlign: isMobile ? "left" : sectionData.centerSectionTextAlign as any || "center",
          marginLeft: isMobile ? 16 : 0,
        }}
        align="left"
        justify="center"
      >
        {typeof sectionData.heading == "string" ? (
          <h2
            style={{
              ...styles.h1,
              fontSize: isMobile ? 50 : 60,
              color: sectionData.textColor || COLORS.textColorDark,
            }}
          >
            {sectionData.heading}
          </h2>
        ) : (
          <>{sectionData.heading}</>
        )}

        {sectionData.subHeading ? (
          typeof sectionData.subHeading == "string" ? (
            <Typography.Text
              style={{
                ...styles.h2,
                color: sectionData.textColor || COLORS.textColorDark,
              }}
            >
              {sectionData.subHeading}
            </Typography.Text>
          ) : (
            <>{sectionData.subHeading}</>
          )
        ) : null}
        {sectionData.btn && (
          <Button
            type="primary"
            onClick={() => {
              if (sectionData.btn?.btnAction) {
                sectionData.btn?.btnAction();
              } else {
                safeWindow.location.href = sectionData.btn!.link!;
              }
            }}
            style={{
              fontWeight: 800,
              fontSize: FONT_SIZE.HEADING_3,
            }}
          >
            {sectionData.btn.txt}
          </Button>
        )}
      </Flex>
      <Flex
        style={{
          width: isMobile ? "calc(100% - 8px)" : "100%",
          padding: isMobile ? "0 4px" : "0",
        }}
        align="center"
        justify={isMobile ? "center" : "flex-start"}
      >
        {sectionData.mainImgUrl ? (
          <img
            loading="lazy"
            decoding="async"
            alt={sectionData.mainImgAltText || ""}
            src={sectionData.mainImgUrl}
            style={{
              width: sectionData.primaryImageSize
                ? sectionData.primaryImageSize
                : "100%",
              maxWidth: 1100,
              margin: "auto",
              marginTop: 16
            }}
          />
        ) : sectionData.mediaUrl ? (
          <video
            preload="none"
            autoPlay
            muted
            loop
            height={isMobile ? 450 : 700}
            style={{ margin: "auto" }}
          >
            <source src={sectionData.mediaUrl} type="video/mp4" />
            Your browser does not support the video tag.
          </video>
        ) : null}
      </Flex>
    </Flex>
  );
};

export { SectionCenter, SectionLeft, SectionRight };
export default SectionCenter;
