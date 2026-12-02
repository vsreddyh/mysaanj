import ViewReport from "../components/ViewReport";
import { useRequireSession } from "../api/useRequireSession";
export default function Report({navigation,route}){
    const ready = useRequireSession(navigation);
    if (!ready) {
        return null;
    }
    return(
            <ViewReport navigation={navigation} route={route}/>
    )
}