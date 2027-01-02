package com.aimsp.intelligence.exception;

/**
 * 인증은 완료되었으나 접근 권한(미허가 계정 또는 관리자 전용 API)이 없을 때 발생하는 예외.
 */
public class ForbiddenException extends RuntimeException {

    public ForbiddenException(String message) {
        super(message);
    }
}
