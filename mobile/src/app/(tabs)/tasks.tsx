import { router } from "expo-router";
import { RefreshControl, View } from "react-native";
import { Plans, Reminders } from "@/components/Assistant";
import { Button, colors, Notice, Page, T, Waiting } from "@/components/ui";
import { useOverview } from "@/lib/useOverview";

export default function Tasks() {
  const { all, trouble, pulling, pull } = useOverview();
  return (
    <Page bar refresh={<RefreshControl refreshing={pulling} tintColor={colors.primary} onRefresh={pull} />}>
      <T size="title" style={{ marginTop: 12 }}>Tasks</T>
      <Notice text={trouble} />
      {!all ? !trouble && <Waiting /> : (
        <>
          <View>
            <T size="heading">Things to do</T>
            {all.reminders.length ? <Reminders list={all.reminders} open /> : <T color={colors.text2}>When a call needs a follow-up, it will be here.</T>}
          </View>
          <View>
            <T size="heading">Plans not called yet</T>
            {all.tasks.length ? <Plans tasks={all.tasks} /> : <T color={colors.text2}>Plans you have not started will wait here.</T>}
          </View>
          <Button text="Create a task" onPress={() => router.push({ pathname: "/assistant/outgoing", params: { mode: "new" } })} />
        </>
      )}
    </Page>
  );
}
