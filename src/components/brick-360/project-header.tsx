import { Flex, Typography } from "antd";
import MetaInfo from "./meta-info";
import { COLORS, FONT_SIZE } from "../../theme/style-constants";
import { forwardRef } from "react";
import { useDevice } from "@/hooks/use-device";

interface ProjectHeaderProps {
  lvnzyProject: any;
}

export const ProjectHeader = forwardRef<any, ProjectHeaderProps>(
  ({ lvnzyProject }, ref) => {
      const { isMobile } = useDevice();
    
    return (
      <>
        {/* Main project upfront score card including metadata */}
        <Flex vertical style={{ padding: "0 8px",  }}>
          <Flex
            vertical
            style={{
              alignItems: "flex-start",
            }}
            gap={8}
          >
            {/* <Typography.Text
              style={{
                margin: "0",
                lineHeight: "100%",
                fontSize: FONT_SIZE.HEADING_3,
                textTransform: "uppercase",
                color: COLORS.textColorMedium,
              }}
            >
              {lvnzyProject?.originalProjectId?.info?.developerId?.name || "Developer"}
            </Typography.Text> */}
            {/* the page's <h1> (the public /brick360/[slug] report has no
                other) - styled exactly like the plain text it replaced:
                antd's Title defaults (margin, weight, line height, size)
                are all overridden here */}
            <Typography.Title
              level={1}
              style={{
                margin: "0",
                lineHeight: "100%",
                fontSize: FONT_SIZE.HEADING_2 * 1.15,
                fontWeight: 500,
              }}
            >
              {lvnzyProject?.meta.projectName}
            </Typography.Title>
          </Flex>
        </Flex>

        {/* One liner & timeline */}
        <Flex
          vertical
          style={{
            margin: "4px 8px",
            width: "initial",
            borderRadius: 8,
            marginBottom: 0
          }}
        >
          <MetaInfo lvnzyProject={lvnzyProject!} ref={ref}></MetaInfo>
        </Flex>
      </>
    );
  },
);
