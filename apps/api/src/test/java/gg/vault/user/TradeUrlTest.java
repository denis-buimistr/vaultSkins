package gg.vault.user;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

import gg.vault.common.ApiException;
import org.junit.jupiter.api.Test;

class TradeUrlTest {

    static final String STEAM_ID = "76561198960265730"; // account id 1000000002

    @Test
    void acceptsOwnTradeUrl() {
        String url = "https://steamcommunity.com/tradeoffer/new/?partner=1000000002&token=AbCdEf12";
        assertThat(UserService.validateTradeUrl(url, STEAM_ID)).isEqualTo(url);
    }

    @Test
    void rejectsSomeoneElsesTradeUrl() {
        assertThatThrownBy(() -> UserService.validateTradeUrl("https://steamcommunity.com/tradeoffer/new/?partner=123&token=AbCdEf12", STEAM_ID))
                .isInstanceOf(ApiException.class).hasMessageContaining("another Steam account");
    }

    @Test
    void rejectsMalformedOrForeignHost() {
        for (String bad : new String[] {
                "http://steamcommunity.com/tradeoffer/new/?partner=1000000002&token=AbCdEf12",
                "https://steamcommunity.com.evil.io/tradeoffer/new/?partner=1000000002&token=AbCdEf12",
                "https://steamcommunity.com/tradeoffer/new/?partner=1000000002&token=short",
                "https://steamcommunity.com/tradeoffer/new/?partner=1000000002&token=AbCdEf12&x=1"}) {
            assertThatThrownBy(() -> UserService.validateTradeUrl(bad, STEAM_ID)).isInstanceOf(ApiException.class);
        }
    }
}
